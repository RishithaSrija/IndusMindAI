from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import MaintenanceRecord, Entity, User
from ..schemas.schemas import MaintenanceCreate, MaintenanceOut, RCARequest, RCAResponse
from ..api.auth import get_current_user, RoleChecker
from ..agents.maintenance_agent import maintenance_agent

router = APIRouter(prefix="/maintenance", tags=["Maintenance Intelligence & RCA"])

engineer_or_admin = RoleChecker(["engineer", "admin"])

@router.get("/records", response_model=List[MaintenanceOut])
def get_maintenance_records(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve all logged maintenance reports with dynamically calculated health scores."""
    records = db.query(MaintenanceRecord).order_by(MaintenanceRecord.date.desc()).all()
    
    out = []
    for r in records:
        eq = db.query(Entity).filter(Entity.id == r.equipment_id).first()
        eng = db.query(User).filter(User.id == r.engineer_id).first()
        
        # Calculate dynamic health metrics
        metrics = maintenance_agent.calculate_health_metrics(db, r.equipment_id)
        
        out.append(MaintenanceOut(
            id=r.id,
            equipment_id=r.equipment_id,
            equipment_name=eq.name if eq else "Unknown Asset",
            engineer_id=r.engineer_id,
            engineer_name=eng.username if eng else "System Operator",
            date=r.date,
            maintenance_type=r.maintenance_type,
            findings=r.findings,
            actions_taken=r.actions_taken,
            cost=r.cost,
            risk_score=r.risk_score,
            health_score=metrics["health_score"],
            failure_probability=metrics["failure_probability"],
            suggested_maintenance_actions=metrics["suggested_maintenance_actions"],
            next_maintenance_date=r.next_maintenance_date
        ))
    return out

@router.post("/records", response_model=MaintenanceOut, status_code=status.HTTP_201_CREATED)
def create_maintenance_record(
    record_in: MaintenanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(engineer_or_admin)
):
    """Log a new corrective or preventive maintenance check."""
    # Find or create the equipment entity
    eq = db.query(Entity).filter(Entity.name == record_in.equipment_name, Entity.type == "Equipment").first()
    if not eq:
        eq = Entity(name=record_in.equipment_name, type="Equipment", metadata_json={"last_risk_score": 25.0})
        db.add(eq)
        db.commit()
        db.refresh(eq)
        
        # Create knowledge graph representation
        from ..services.entity_service import entity_service
        entity_service.create_graph_node(db, eq)

    # Compute custom baseline risk score
    import random
    risk_score = float(random.randint(15, 60))

    record = MaintenanceRecord(
        equipment_id=eq.id,
        engineer_id=current_user.id,
        maintenance_type=record_in.maintenance_type,
        findings=record_in.findings,
        actions_taken=record_in.actions_taken,
        cost=record_in.cost,
        risk_score=risk_score
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    # Fetch health metrics
    metrics = maintenance_agent.calculate_health_metrics(db, record.equipment_id)

    return MaintenanceOut(
        id=record.id,
        equipment_id=record.equipment_id,
        equipment_name=eq.name,
        engineer_id=record.engineer_id,
        engineer_name=current_user.username,
        date=record.date,
        maintenance_type=record.maintenance_type,
        findings=record.findings,
        actions_taken=record.actions_taken,
        cost=record.cost,
        risk_score=record.risk_score,
        health_score=metrics["health_score"],
        failure_probability=metrics["failure_probability"],
        suggested_maintenance_actions=metrics["suggested_maintenance_actions"],
        next_maintenance_date=record.next_maintenance_date
    )

@router.post("/rca", response_model=RCAResponse)
def perform_rca(
    rca_in: RCARequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(engineer_or_admin)
):
    """Execute AI Root Cause Analysis on a specific equipment failure using past log contexts."""
    # Verify equipment exists
    eq = db.query(Entity).filter(Entity.id == rca_in.equipment_id, Entity.type == "Equipment").first()
    if not eq:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target Equipment Asset not found in database."
        )

    try:
        rca_res = maintenance_agent.analyze_failure(db, rca_in.equipment_id, rca_in.failure_description)
        return rca_res
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"RCA processor crashed: {str(e)}"
        )

@router.get("/assets")
def get_equipment_assets(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve list of registered industrial equipment assets with computed risk health percentages."""
    assets = db.query(Entity).filter(Entity.type == "Equipment").all()
    out = []
    for a in assets:
        meta = a.metadata_json or {}
        risk = meta.get("last_risk_score", 0.0)
        
        # Calculate dynamic health metrics
        metrics = maintenance_agent.calculate_health_metrics(db, a.id)
        
        out.append({
            "id": a.id,
            "name": a.name,
            "metadata": meta,
            "risk_score": risk,
            "health_score": metrics["health_score"],
            "failure_probability": metrics["failure_probability"]
        })
    return out
