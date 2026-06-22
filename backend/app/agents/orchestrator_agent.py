import os
import logging
from typing import TypedDict, List, Dict, Any
from sqlalchemy.orm import Session
from langgraph.graph import StateGraph, END

from ..services.ocr_service import ocr_service
from .ingestion_agent import ingestion_agent
from .compliance_agent import compliance_agent
from ..database.models import Document
from ..database.connection import SessionLocal

logger = logging.getLogger("indusmind.orchestrator")

# 1. Define Agent State Structure
class AgentState(TypedDict):
    document_id: int
    file_path: str
    file_type: str
    raw_text: str
    classification: str
    summary: str
    compliance_score: float
    status: str
    errors: List[str]

# 2. Define Node Operations
def ocr_node(state: AgentState) -> AgentState:
    """OCR/Extract text from document file."""
    doc_id = state["document_id"]
    file_path = state["file_path"]
    file_type = state["file_type"]
    
    logger.info(f"[Orchestrator Stage 1] Running OCR extraction on: {file_path}")
    errors = state.get("errors", [])
    
    try:
        text = ocr_service.extract_text(file_path, file_type)
        if not text.strip():
            raise ValueError("Extracted document text content is empty.")
        state["raw_text"] = text
        state["status"] = "Text Extracted"
    except Exception as e:
        logger.error(f"OCR Node Error: {e}")
        state["raw_text"] = f"[Extraction error: {str(e)}]"
        state["status"] = "OCR Failed"
        errors.append(f"OCR Node: {str(e)}")
        
    state["errors"] = errors
    return state

def ingest_node(state: AgentState) -> AgentState:
    """Classify document, extract entities/relationships and build RAG indices."""
    doc_id = state["document_id"]
    raw_text = state["raw_text"]
    errors = state.get("errors", [])
    
    logger.info(f"[Orchestrator Stage 2] Extracting Entities/Relations and building FAISS for doc ID: {doc_id}")
    
    db = SessionLocal()
    try:
        analysis = ingestion_agent.process_document(db, doc_id, raw_text)
        state["classification"] = analysis.get("classification", "Unclassified")
        state["summary"] = analysis.get("summary", "")
        state["status"] = "Ingestion Complete"
    except Exception as e:
        logger.error(f"Ingestion Node Error: {e}")
        state["classification"] = "Error"
        state["summary"] = f"Extraction failed: {str(e)}"
        state["status"] = "Ingestion Failed"
        errors.append(f"Ingest Node: {str(e)}")
    finally:
        db.close()
        
    state["errors"] = errors
    return state

def audit_node(state: AgentState) -> AgentState:
    """Run Compliance checker node if document contains standard regulations or guidelines."""
    doc_id = state["document_id"]
    errors = state.get("errors", [])
    
    logger.info(f"[Orchestrator Stage 3] Auditing document {doc_id} for compliance scoring")
    
    db = SessionLocal()
    try:
        # Run compliance audit
        result = compliance_agent.audit_document(db, doc_id)
        state["compliance_score"] = result.compliance_score
        state["status"] = "Compliance Audited"
    except Exception as e:
        logger.error(f"Compliance Node Error: {e}")
        state["compliance_score"] = 0.0
        state["status"] = "Compliance Audit Failed"
        errors.append(f"Audit Node: {str(e)}")
    finally:
        db.close()
        
    state["errors"] = errors
    return state

# 3. Assemble and Compile LangGraph Workflow
workflow = StateGraph(AgentState)

workflow.add_node("ocr", ocr_node)
workflow.add_node("ingest", ingest_node)
workflow.add_node("audit", audit_node)

# Set execution pathway
workflow.set_entry_point("ocr")
workflow.add_edge("ocr", "ingest")
workflow.add_edge("ingest", "audit")
workflow.add_edge("audit", END)

orchestrator_graph = workflow.compile()

class OrchestratorAgent:
    def run_pipeline(self, document_id: int, file_path: str, file_type: str):
        """Invoke the LangGraph pipeline synchronously for a document."""
        initial_state = AgentState(
            document_id=document_id,
            file_path=file_path,
            file_type=file_type,
            raw_text="",
            classification="Pending",
            summary="",
            compliance_score=0.0,
            status="Initiated",
            errors=[]
        )
        
        logger.info(f"Triggering LangGraph pipeline execution for document ID: {document_id}")
        
        try:
            final_state = orchestrator_graph.invoke(initial_state)
            
            # Update Document status in DB
            db = SessionLocal()
            doc = db.query(Document).filter(Document.id == document_id).first()
            if doc:
                if final_state.get("errors"):
                    doc.processed_status = f"failed: {'; '.join(final_state['errors'])}"
                else:
                    doc.processed_status = "completed"
                db.commit()
            db.close()
            
            logger.info(f"LangGraph pipeline completed successfully for ID {document_id}")
            return final_state
        except Exception as e:
            logger.error(f"LangGraph pipeline crashed: {e}")
            db = SessionLocal()
            doc = db.query(Document).filter(Document.id == document_id).first()
            if doc:
                doc.processed_status = f"failed: pipeline exception {str(e)}"
                db.commit()
            db.close()
            return initial_state

orchestrator_agent = OrchestratorAgent()
