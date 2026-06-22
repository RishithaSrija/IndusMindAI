import json
import logging
from sqlalchemy.orm import Session
from ..services.llm_service import llm_service
from ..services.entity_service import entity_service
from ..services.rag_service import rag_service
from ..database.models import Document

logger = logging.getLogger("indusmind.ingestion_agent")

class IngestionAgent:
    def process_document(self, db: Session, document_id: int, raw_text: str) -> dict:
        """Analyze document text, extract summary, classify it, extract entities, relationships, and index in FAISS."""
        logger.info(f"Ingestion Agent starting processing for document ID {document_id}")
        
        # 1. Chunk and index raw text in FAISS vector store
        chunks = self.chunk_text(raw_text, chunk_size=500, overlap=50)
        doc = db.query(Document).filter(Document.id == document_id).first()
        if doc:
            # Update text and state
            doc.raw_text = raw_text
            doc.processed_status = "processing"
            db.commit()
            
            # Save chunks to RAG Vector store
            rag_service.add_chunks(document_id, doc.filename, chunks)
            
        # 2. Extract Entities, Relationships, Summary, and Classification via Gemini API
        prompt = f"""
        Analyze the following industrial document text. Provide your output in valid JSON matching this schema:
        {{
            "classification": "string (e.g. Standard Operating Procedure, Maintenance Report, Safety Guideline, Incident Report, Audit Finding)",
            "summary": "string (high-level 2-3 sentence overview)",
            "entities": [
                {{
                    "name": "string (exact name of entity, e.g. Pump P101, John Smith, ISO 9051)",
                    "type": "string (MUST be one of: Equipment, Person, Maintenance, Incident, Date, Regulation)",
                    "metadata": {{
                        "description": "string description",
                        "tag_number": "string if equipment",
                        "role": "string if person"
                    }}
                }}
            ],
            "relationships": [
                {{
                    "source": "string (entity name)",
                    "source_type": "string (entity type)",
                    "target": "string (entity name)",
                    "target_type": "string (entity type)",
                    "type": "string (MUST be one of: maintained_by, reported_in, caused_by, governed_by, related_to)",
                    "description": "brief description of how they are related"
                }}
            ]
        }}

        Do NOT include any markdown code blocks (like ```json) in your response, just return the raw JSON string.

        Document Text:
        {raw_text[:12000]}
        """
        
        system_instruction = "You are a professional industrial intelligence engineer who parses logs, manuals, standards, and datasheets to extract precise entities and operational structures."
        
        analysis_str = llm_service.query(prompt, system_instruction=system_instruction, json_mode=True)
        
        try:
            analysis = json.loads(analysis_str)
        except Exception as e:
            logger.error(f"Failed to parse ingestion JSON from LLM: {e}. Output was: {analysis_str}")
            # Minimal default structure
            analysis = {
                "classification": "Unclassified",
                "summary": "Processed document with fallback parser.",
                "entities": [],
                "relationships": []
            }

        # 3. Store in Database
        if doc:
            doc.summary = analysis.get("summary", "")
            doc.metadata_json = {
                "classification": analysis.get("classification", "Unclassified"),
                "chunk_count": len(chunks),
                "character_count": len(raw_text)
            }
            doc.processed_status = "completed"
            db.commit()

        # 4. Save Extracted Entities & Relationships to build Knowledge Graph
        stored_entities = {}
        for ent in analysis.get("entities", []):
            name = ent.get("name")
            e_type = ent.get("type")
            meta = ent.get("metadata", {})
            if name and e_type:
                entity_obj = entity_service.get_or_create_entity(db, name, e_type, meta)
                stored_entities[(name.lower(), e_type.lower())] = entity_obj

        for rel in analysis.get("relationships", []):
            src_name = rel.get("source")
            src_type = rel.get("source_type")
            tgt_name = rel.get("target")
            tgt_type = rel.get("target_type")
            r_type = rel.get("type")
            desc = rel.get("description", "")
            
            if src_name and src_type and tgt_name and tgt_type and r_type:
                # Resolve or create source/target entities
                src_ent = stored_entities.get((src_name.lower(), src_type.lower()))
                if not src_ent:
                    src_ent = entity_service.get_or_create_entity(db, src_name, src_type)
                
                tgt_ent = stored_entities.get((tgt_name.lower(), tgt_type.lower()))
                if not tgt_ent:
                    tgt_ent = entity_service.get_or_create_entity(db, tgt_name, tgt_type)
                
                entity_service.add_relationship(db, src_ent, tgt_ent, r_type, desc)

        return analysis

    def chunk_text(self, text: str, chunk_size: int = 500, overlap: int = 50) -> list:
        """Split text into overlapping sliding-window chunks for indexing."""
        words = text.split()
        chunks = []
        for i in range(0, len(words), chunk_size - overlap):
            chunk_words = words[i:i + chunk_size]
            if len(chunk_words) > 20: # Exclude tiny trivial chunks
                chunks.append(" ".join(chunk_words))
        return chunks

ingestion_agent = IngestionAgent()
