import os
import json
import logging
import google.generativeai as genai
from ..core.config import settings

logger = logging.getLogger("indusmind.llm")

class LLMService:
    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        if self.api_key:
            try:
                genai.configure(api_key=self.api_key)
                logger.info("Gemini LLM service initialized successfully.")
            except Exception as e:
                logger.error(f"Failed to configure Gemini LLM: {e}")
        else:
            logger.warning("GEMINI_API_KEY not found. Using local mock generator.")

    def query(self, prompt: str, system_instruction: str = None, json_mode: bool = False) -> str:
        """Query Gemini API with system instructions and JSON format output if needed."""
        if self.api_key:
            try:
                config = {}
                if json_mode:
                    config["response_mime_type"] = "application/json"

                model = genai.GenerativeModel(
                    model_name="gemini-1.5-flash",
                    generation_config=config,
                    system_instruction=system_instruction
                )
                
                response = model.generate_content(prompt)
                if response.text:
                    return response.text
            except Exception as e:
                logger.error(f"Error querying Gemini model: {e}. Executing mock fallback.")

        # Fallback Mock logic
        return self._generate_fallback(prompt, json_mode)

    def _generate_fallback(self, prompt: str, json_mode: bool) -> str:
        """Generate high-quality mock responses matching the expected structure of the prompts."""
        lower_prompt = prompt.lower()
        
        if json_mode:
            # Document entity extraction mock
            if "entity" in lower_prompt or "relations" in lower_prompt:
                return json.dumps({
                    "classification": "Technical Specification",
                    "summary": "This document outlines standard operating parameters and safety guidelines for processing plants.",
                    "entities": [
                        {"name": "P-101A", "type": "Equipment", "metadata": {"description": "Primary Feed Pump"}},
                        {"name": "John Doe", "type": "Person", "metadata": {"role": "Lead Maintenance Engineer"}},
                        {"name": "Factory Act 1948 Section 21", "type": "Regulation", "metadata": {"topic": "Fencing of machinery"}},
                        {"name": "Incident #402", "type": "Incident", "metadata": {"date": "2026-04-12", "severity": "Medium"}}
                    ],
                    "relationships": [
                        {"source": "John Doe", "source_type": "Person", "target": "P-101A", "target_type": "Equipment", "type": "maintained_by", "description": "Conducted annual lubrication"},
                        {"source": "P-101A", "source_type": "Equipment", "target": "Factory Act 1948 Section 21", "target_type": "Regulation", "type": "governed_by", "description": "Safety compliance requirements"},
                        {"source": "P-101A", "source_type": "Equipment", "target": "Incident #402", "target_type": "Incident", "type": "caused_incident", "description": "Overheating due to seal leakage"}
                    ]
                }, indent=2)

            # Maintenance RCA mock
            elif "rca" in lower_prompt or "failure" in lower_prompt:
                return json.dumps({
                    "root_cause": "Thermal run-away triggered by secondary seal degradation in P-101A. The bearing failed due to subsequent dry run friction, which escalated into casing deformation.",
                    "failure_trends": "Failure matches signature of bearing fatigue seen in Q3 2025. Recurring wear occurs every 350 operating hours due to pressure spikes.",
                    "predictive_suggestions": [
                        "Deploy vibration sensors on P-101A housing to detect early frequency shifts.",
                        "Configure dual-seal fluid barriers with temperature alarms set at 85°C.",
                        "Revise quarterly seal replacement checklist to require micro-leak dye checks."
                    ],
                    "risk_score": 68.5
                }, indent=2)

            # Quality and Compliance checklist mock
            elif "compliance" in lower_prompt or "gap" in lower_prompt:
                return json.dumps({
                    "regulation_name": "ISO 45001 / Factory Act Compliance",
                    "compliance_score": 82.0,
                    "missing_requirements": [
                        "Lack of documented dual-barrier interlock procedures under Section 21 of the Factory Act.",
                        "No records of emergency trip tests for P-101A performed during Q1-Q2 2026."
                    ],
                    "recommended_actions": [
                        "Perform an immediate audit of machinery fencing alignments.",
                        "Establish an interlock test schedule and document all logs in the central repository.",
                        "Schedule ISO 45001 safety training modules for all operations engineers."
                    ]
                }, indent=2)

            # Lessons learned pattern detection mock
            elif "lessons" in lower_prompt or "near-miss" in lower_prompt:
                return json.dumps({
                    "pattern_detected": "Common bearing failure mode on high-pressure fluid transfer loops.",
                    "recurring_issue_analysis": "Three near-miss logs identify pump seal micro-leaks leading to hot surface contact. Operators report alarm suppression during startup cycles.",
                    "preventive_recommendations": [
                        "Implement automated interlocks to prevent alarm silencing during startup phase.",
                        "Mandate daily visual inspections for all high-risk transfer loop pumps."
                    ],
                    "proactive_alerts": [
                        "ALERT: Pump P-101A risk index has exceeded safe operational threshold based on cumulative seal fatigue."
                    ]
                }, indent=2)

            # General default JSON
            return json.dumps({"status": "success", "message": "Fallback response executed successfully."})
        
        else:
            # Text based response for Copilot Chat
            if "p-101a" in lower_prompt:
                return "Equipment P-101A is the Primary Feed Pump. According to maintenance records, it experienced an overheating incident (#402) on 2026-04-12 due to a secondary seal leak. Lead Engineer John Doe performed corrective repairs. To avoid recurrence, it is governed by Section 21 of the Factory Act, which mandates secure fencing and active temperature monitoring."
            elif "safety" in lower_prompt or "regulation" in lower_prompt:
                return "Industrial safety guidelines are governed by the Factory Act, PESO, and OISD regulations. Key directives include ensuring protective enclosures on rotating machinery, maintaining dual isolation valves on hydrocarbon lines, and logging weekly safety tests."
            
            return "Based on the industrial documents ingested, the equipment is operational but requires routine vibration scans every 500 running hours to prevent bearing degradation. Let me know if you would like me to retrieve specific maintenance checklists."

llm_service = LLMService()
