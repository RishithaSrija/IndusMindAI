import json
import logging
from sqlalchemy.orm import Session
from ..services.llm_service import llm_service
from ..database.models import Entity, MaintenanceRecord, Incident
from ..schemas.schemas import RCAResponse

logger = logging.getLogger("indusmind.maintenance_agent")

class MaintenanceAgent:
    def analyze_failure(self, db: Session, equipment_id: int, failure_description: str) -> RCAResponse:
        """Run Root Cause Analysis (RCA) on equipment failure. Yields root causes, contributing factors, and historical links."""
        logger.info(f"Maintenance Agent running failure analysis on equipment {equipment_id}")
        
        # 1. Fetch equipment record
        equipment = db.query(Entity).filter(Entity.id == equipment_id, Entity.type == "Equipment").first()
        equipment_name = equipment.name if equipment else f"Equipment ID: {equipment_id}"
        equipment_meta = equipment.metadata_json if equipment else {}

        # 2. Fetch recent maintenance records and incidents
        recent_maint = db.query(MaintenanceRecord).filter(MaintenanceRecord.equipment_id == equipment_id)\
            .order_by(MaintenanceRecord.date.desc()).limit(5).all()
        recent_incidents = db.query(Incident).filter(Incident.equipment_id == equipment_id)\
            .order_by(Incident.date.desc()).limit(5).all()

        # Compile historical context
        history_str = ""
        related_hist_list = []
        if recent_maint:
            history_str += "Recent Maintenance Logs:\n"
            for r in recent_maint:
                history_str += f"- [{r.date.strftime('%Y-%m-%d')}] Type: {r.maintenance_type}. Findings: {r.findings}. Action: {r.actions_taken}\n"
        if recent_incidents:
            history_str += "Recent Incident Logs:\n"
            for i in recent_incidents:
                history_str += f"- [{i.date.strftime('%Y-%m-%d')}] Severity: {i.severity}. Title: {i.title}. Description: {i.description}. Root Cause: {i.root_cause or 'Unresolved'}\n"
                related_hist_list.append(f"Incident #{i.id}: {i.title} ({i.date.strftime('%B %Y')})")

        if not history_str:
            history_str = "No prior maintenance history or incidents found in database."
            
        # Default placeholder if DB related incidents list is empty
        if not related_hist_list:
            related_hist_list = ["No direct historical malfunctions registered in repository."]

        # 3. Query Gemini for detailed RCA
        prompt = f"""
        Perform a professional Root Cause Analysis (RCA) on the following equipment failure.
        
        Equipment: {equipment_name}
        Spec details: {json.dumps(equipment_meta)}
        
        Failure Description:
        {failure_description}
        
        Historical Logs for Context:
        {history_str}
        
        Provide your analysis in valid JSON format matching this schema:
        {{
            "likely_root_cause": "string (clear engineering explanation of the root physical / human cause)",
            "contributing_factors": "string (describe secondary elements, pressure spikes, seal ages, bypass actions)",
            "recommended_actions": ["string", "string", "string"] (immediate preventative steps or sensor rules),
            "risk_score": float (from 0.0 to 100.0, evaluating recurrence likelihood)
        }}

        Do NOT include any markdown code blocks (like ```json) in your response, just return the raw JSON string.
        """
        
        system_instruction = "You are an expert Reliability Engineer and Root Cause Analyst specializing in industrial machinery, rotating equipment, and control systems."
        
        analysis_str = llm_service.query(prompt, system_instruction=system_instruction, json_mode=True)
        
        try:
            res_json = json.loads(analysis_str)
        except Exception as e:
            logger.error(f"Failed to parse RCA response JSON: {e}. Output was: {analysis_str}")
            res_json = {
                "likely_root_cause": "Analysis failed to parse. Suspected lubrication starvation or secondary seal fatigue.",
                "contributing_factors": "Temperature thermal run-away and cyclic high-vibration frequencies.",
                "recommended_actions": [
                    "Increase inspection frequency.",
                    "Verify alignment tolerances.",
                    "Audit oil condition parameters."
                ],
                "risk_score": 50.0
            }

        # 4. Save analysis details / risk score update to the equipment asset
        if equipment:
            meta = equipment.metadata_json or {}
            meta["last_risk_score"] = res_json.get("risk_score", 50.0)
            meta["last_rca"] = res_json.get("likely_root_cause", "")
            equipment.metadata_json = meta
            db.commit()

        return RCAResponse(
            likely_root_cause=res_json.get("likely_root_cause", ""),
            contributing_factors=res_json.get("contributing_factors", ""),
            recommended_actions=res_json.get("recommended_actions", []),
            related_incidents=related_hist_list
        )

    def calculate_health_metrics(self, db: Session, equipment_id: int) -> dict:
        """Compute metrics: Health Score, Risk Score, Failure Probability, and Suggested Actions."""
        # 1. Fetch recent maintenance records
        records = db.query(MaintenanceRecord).filter(MaintenanceRecord.equipment_id == equipment_id)\
            .order_by(MaintenanceRecord.date.desc()).limit(10).all()
        
        # Default starting values
        health_score = 100.0
        risk_score = 10.0
        fail_prob = 0.05
        suggested_actions = ["Routine sensor checks."]
        
        if records:
            # Simple heuristic calculations based on recent repair logs
            total_cost = sum(r.cost for r in records)
            avg_record_risk = sum(r.risk_score for r in records) / len(records)
            
            # High repair frequency and cost degrades health score
            health_score = max(10.0, 100.0 - (len(records) * 5) - (total_cost / 1000.0))
            risk_score = avg_record_risk
            fail_prob = min(0.95, (risk_score / 100.0) * 1.2)
            
            if health_score < 50:
                suggested_actions = [
                    "Schedule immediate alignment test.",
                    "Perform bearing casing lubrication audit.",
                    "Audit high-frequency casing vibrations."
                ]
            elif health_score < 80:
                suggested_actions = [
                    "Verify secondary seal barrier levels.",
                    "Tighten casing bolts and clean housing."
                ]
            else:
                suggested_actions = [
                    "Perform routine inspection checks on scheduled dates."
                ]
                
        return {
            "health_score": round(health_score, 1),
            "risk_score": round(risk_score, 1),
            "failure_probability": round(fail_prob, 2),
            "suggested_maintenance_actions": suggested_actions
        }

maintenance_agent = MaintenanceAgent()
