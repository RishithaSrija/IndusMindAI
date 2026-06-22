import json
import logging
from sqlalchemy.orm import Session
from ..services.llm_service import llm_service
from ..database.models import ComplianceResult, Document

logger = logging.getLogger("indusmind.compliance_agent")

class ComplianceAgent:
    def audit_document(self, db: Session, document_id: int, auditor_id: int = None) -> ComplianceResult:
        """Audit a document's text against safety standards (Factory Act, OISD, PESO, ISO) using Gemini."""
        logger.info(f"Compliance Agent running audit on document ID {document_id}")
        
        # 1. Fetch document raw text
        doc = db.query(Document).filter(Document.id == document_id).first()
        if not doc:
            raise ValueError(f"Document with ID {document_id} not found.")

        raw_text = doc.raw_text or ""
        if not raw_text.strip():
            result = ComplianceResult(
                document_id=document_id,
                regulation_name="General Safety Standard",
                compliance_score=0.0,
                missing_requirements=["Document has no readable text content."],
                recommended_actions=["Upload a valid text-based file or rerun OCR extraction."],
                risk_level="Critical",
                suggested_corrections=["Rerun OCR parsing on document bytes."],
                auditor_id=auditor_id
            )
            db.add(result)
            db.commit()
            db.refresh(result)
            return result

        # 2. Query Gemini to inspect compliance
        prompt = f"""
        Perform a rigorous safety and quality compliance audit on the following industrial text.
        Determine alignment with relevant regulatory standards including:
        - Factory Act (Section 21 - Machinery fencing, Section 32 - Floors/Stairs, etc.)
        - OISD (Oil Industry Safety Directorate standards for hydrocarbon isolation and fire systems)
        - PESO (Petroleum and Explosives Safety Organisation guidelines for vessels/storage)
        - ISO 9001 (Quality Management)
        - ISO 45001 (Occupational Health and Safety)

        Analyze which standards are referenced, if any criteria are missed, and what remediation is required.
        Provide your audit analysis in valid JSON format matching this schema:
        {{
            "regulation_name": "string (name of the primary standard, e.g., 'Factory Act 1948 - Machinery Fencing' or 'ISO 45001:2018')",
            "compliance_score": float (from 0.0 to 100.0, indicating overall alignment score),
            "missing_requirements": ["string", "string"] (list of gaps, absent documentation, missing safety items),
            "recommended_actions": ["string", "string"] (list of general recommendations),
            "risk_level": "string (MUST be one of: Low, Medium, High, Critical based on safety violation magnitude)",
            "suggested_corrections": ["string", "string"] (list of specific technical corrections to achieve compliance)
        }}

        Do NOT include any markdown code blocks (like ```json) in your response, just return the raw JSON string.

        Text Content to Audit:
        {raw_text[:12000]}
        """

        system_instruction = "You are a lead safety auditor and inspector experienced in ISO standards, Indian Factory Acts, PESO licensing, and OISD refinery safety codes."
        
        audit_str = llm_service.query(prompt, system_instruction=system_instruction, json_mode=True)
        
        try:
            res_json = json.loads(audit_str)
        except Exception as e:
            logger.error(f"Failed to parse compliance audit JSON: {e}. Output was: {audit_str}")
            res_json = {
                "regulation_name": "General Safety Compliance",
                "compliance_score": 50.0,
                "missing_requirements": ["Unable to parse structured audit results from document scan."],
                "recommended_actions": ["Perform manual verification of safety certifications."],
                "risk_level": "Medium",
                "suggested_corrections": ["Schedule physical walk-through audit of the target sector."]
            }

        # 3. Save ComplianceResult to Database
        reg_name = res_json.get("regulation_name", "General Safety Standard")
        result = db.query(ComplianceResult).filter(
            ComplianceResult.document_id == document_id,
            ComplianceResult.regulation_name == reg_name
        ).first()

        if not result:
            result = ComplianceResult(
                document_id=document_id,
                regulation_name=reg_name,
                compliance_score=res_json.get("compliance_score", 50.0),
                missing_requirements=res_json.get("missing_requirements", []),
                recommended_actions=res_json.get("recommended_actions", []),
                risk_level=res_json.get("risk_level", "Medium"),
                suggested_corrections=res_json.get("suggested_corrections", []),
                auditor_id=auditor_id
            )
            db.add(result)
        else:
            result.compliance_score = res_json.get("compliance_score", 50.0)
            result.missing_requirements = res_json.get("missing_requirements", [])
            result.recommended_actions = res_json.get("recommended_actions", [])
            result.risk_level = res_json.get("risk_level", "Medium")
            result.suggested_corrections = res_json.get("suggested_corrections", [])
            result.auditor_id = auditor_id
            
        db.commit()
        db.refresh(result)
        
        return result

compliance_agent = ComplianceAgent()
