import json
import logging
from sqlalchemy.orm import Session
from ..services.llm_service import llm_service
from ..services.rag_service import rag_service
from ..database.models import Incident, MaintenanceRecord, Entity, Document

logger = logging.getLogger("indusmind.reasoning_engine")

class CrossDocReasoningEngine:
    def reason_across_docs(self, db: Session, query: str) -> dict:
        """Gathers text context from documents, maintenance records, and incidents to answer complex reasoning queries."""
        # 1. Search vector DB for semantic document snippets
        search_results = rag_service.search(query, top_k=4)
        doc_context = ""
        source_docs = []
        for res in search_results:
            doc_context += f"[Document: {res['filename']} Page: {res['page_number']}] {res['snippet']}\n\n"
            source_docs.append(res['filename'])
            
        # 2. Search SQL for matching incidents
        # Split terms to do a search
        terms = [t for t in query.split() if len(t) > 3]
        term_q = terms[0] if terms else query
        q = f"%{term_q}%"
        
        incidents = db.query(Incident).filter(Incident.title.ilike(q) | Incident.description.ilike(q)).limit(3).all()
        incident_context = ""
        for i in incidents:
            incident_context += f"[Incident Report: {i.title}] Severity: {i.severity} | Description: {i.description} | Root Cause: {i.root_cause}\n\n"
            source_docs.append(f"Incident: {i.title}")
            
        # 3. Search SQL for maintenance records
        maint = db.query(MaintenanceRecord).filter(MaintenanceRecord.findings.ilike(q)).limit(3).all()
        maint_context = ""
        for m in maint:
            eq = db.query(Entity).filter(Entity.id == m.equipment_id).first()
            eq_name = eq.name if eq else f"Asset #{m.equipment_id}"
            maint_context += f"[Maintenance Record for {eq_name}] Type: {m.maintenance_type} | Findings: {m.findings} | Actions: {m.actions_taken}\n\n"
            source_docs.append(f"Maintenance Log: {eq_name}")

        source_docs = list(set(source_docs))
        if not source_docs:
            source_docs = ["System Operations Registry"]

        # 4. Construct Gemini prompt for cross-document synthesis
        prompt = f"""
        Perform a cross-document reasoning task to answer the user query. Synthesize evidence from all sources provided below:
        
        PROCEDURE DOCUMENTS CHECKLISTS:
        {doc_context if doc_context else "No standard procedure document matches found."}
        
        INCIDENT HISTORIES:
        {incident_context if incident_context else "No historical incidents matching query parameters found."}
        
        MAINTENANCE REPAIRS REGISTER:
        {maint_context if maint_context else "No repair records matching query parameters found."}
        
        Query:
        "{query}"
        
        Provide a unified comprehensive answer that merges this evidence. Output your analysis in valid JSON format matching this schema:
        {{
            "answer": "string (your comprehensive synthesis with specific references to the source files, incidents, and maintenance logs)",
            "confidence_score": float (from 0.0 to 100.0, evaluating how well the records confirm this synthesis)
        }}
        Do NOT include any markdown blocks.
        """
        
        system_instruction = "You are a lead industrial operations systems reasoning agent. You analyze disparate logs to form comprehensive reliability and safety conclusions."
        
        response_str = llm_service.query(prompt, system_instruction=system_instruction, json_mode=True)
        
        try:
            res_json = json.loads(response_str)
        except Exception as e:
            logger.error(f"Failed to parse cross-document reasoning JSON: {e}")
            res_json = {
                "answer": "Unable to extract unified evidence across maintenance and safety documents. Please try a query with matching asset keywords.",
                "confidence_score": 30.0
            }
            
        return {
            "generated_answer": res_json.get("answer", ""),
            "confidence_score": res_json.get("confidence_score", 50.0),
            "source_documents": source_docs
        }

reasoning_engine = CrossDocReasoningEngine()
