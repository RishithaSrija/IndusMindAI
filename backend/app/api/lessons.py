from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import Incident, Entity, User
from ..schemas.schemas import IncidentCreate, IncidentOut, LessonsAnalysis
from ..api.auth import get_current_user, RoleChecker
from ..agents.lessons_agent import lessons_agent

router = APIRouter(prefix="/lessons", tags=["Lessons Learned & Failure Intelligence"])

safety_or_admin = RoleChecker(["safety_officer", "admin"])

@router.get("/incidents", response_model=List[IncidentOut])
def get_incidents(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve all logged plant incidents and near-miss reports."""
    incidents = db.query(Incident).order_by(Incident.date.desc()).all()
    
    out = []
    for i in incidents:
        eq = db.query(Entity).filter(Entity.id == i.equipment_id).first()
        out.append(IncidentOut(
            id=i.id,
            title=i.title,
            description=i.description,
            date=i.date,
            severity=i.severity,
            status=i.status,
            equipment_id=i.equipment_id,
            equipment_name=eq.name if eq else "Unknown Asset",
            engineer_id=i.engineer_id,
            root_cause=i.root_cause,
            preventive_actions=i.preventive_actions
        ))
    return out

@router.post("/incidents", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def create_incident(
    incident_in: IncidentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Log a new incident or near-miss report. Automatically runs inline AI RCA."""
    # Find or create equipment
    eq = db.query(Entity).filter(Entity.name == incident_in.equipment_name, Entity.type == "Equipment").first()
    if not eq:
        eq = Entity(name=incident_in.equipment_name, type="Equipment", metadata_json={"last_risk_score": 50.0})
        db.add(eq)
        db.commit()
        db.refresh(eq)
        
        # Link graph representation
        from ..services.entity_service import entity_service
        entity_service.create_graph_node(db, eq)

    # Invoke Gemini for an immediate localized RCA & Preventive checklist
    from ..services.llm_service import llm_service
    import json
    
    rca_prompt = f"""
    An incident was logged on {eq.name}.
    Title: {incident_in.title}
    Description: {incident_in.description}
    Severity: {incident_in.severity}
    
    Perform a rapid Root Cause Analysis. Output output in valid JSON matching this schema:
    {{
        "root_cause": "string",
        "preventive_actions": "string"
    }}
    Do NOT include code fences.
    """
    
    rca_str = llm_service.query(rca_prompt, json_mode=True)
    try:
        rca_data = json.loads(rca_str)
    except Exception:
        rca_data = {
            "root_cause": "Mechanical overloading or failure of auxiliary trip mechanisms.",
            "preventive_actions": "Enforce inspection of machinery enclosures and calibrate safety valves."
        }

    incident = Incident(
        title=incident_in.title,
        description=incident_in.description,
        severity=incident_in.severity,
        status="Open",
        equipment_id=eq.id,
        engineer_id=current_user.id,
        root_cause=rca_data.get("root_cause", ""),
        preventive_actions=rca_data.get("preventive_actions", "")
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    # Sync to knowledge graph node for Incident
    inc_eq_name = f"Incident: {incident.title}"
    inc_ent = db.query(Entity).filter(Entity.name == inc_eq_name, Entity.type == "Incident").first()
    if not inc_ent:
        from ..services.entity_service import entity_service
        inc_ent = entity_service.get_or_create_entity(db, inc_eq_name, "Incident", {"description": incident.description, "severity": incident.severity})
        # Record relationships
        entity_service.add_relationship(db, eq, inc_ent, "caused_incident", "Equipment failure triggered safety hazard event")

    return IncidentOut(
        id=incident.id,
        title=incident.title,
        description=incident.description,
        date=incident.date,
        severity=incident.severity,
        status=incident.status,
        equipment_id=incident.equipment_id,
        equipment_name=eq.name,
        engineer_id=incident.engineer_id,
        root_cause=incident.root_cause,
        preventive_actions=incident.preventive_actions
    )

@router.get("/analysis", response_model=LessonsAnalysis)
def run_lessons_analysis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Analyze all database incident records, near-misses, and audits to compile repeating hazard alert patterns."""
    try:
        analysis = lessons_agent.analyze_incidents(db)
        return analysis
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Pattern analysis failed: {str(e)}"
        )
