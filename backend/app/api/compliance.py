from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import ComplianceResult, AuditRecord, Document
from ..schemas.schemas import ComplianceResultOut, AuditRecordCreate, AuditRecordOut
from ..api.auth import get_current_user, User, RoleChecker
from ..agents.compliance_agent import compliance_agent

router = APIRouter(prefix="/compliance", tags=["Compliance & Audits"])

safety_officer_or_auditor = RoleChecker(["safety_officer", "auditor"])

@router.get("/results", response_model=List[ComplianceResultOut])
def get_compliance_results(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve scoring result checklist from all audited documents."""
    results = db.query(ComplianceResult).order_by(ComplianceResult.audit_date.desc()).all()
    
    out = []
    for r in results:
        m_req = r.missing_requirements or []
        r_act = r.recommended_actions or []
        s_cor = r.suggested_corrections or []
        
        out.append(ComplianceResultOut(
            id=r.id,
            document_id=r.document_id,
            regulation_name=r.regulation_name,
            compliance_score=r.compliance_score,
            missing_requirements=m_req if isinstance(m_req, list) else [m_req],
            recommended_actions=r_act if isinstance(r_act, list) else [r_act],
            risk_level=r.risk_level or "Medium",
            suggested_corrections=s_cor if isinstance(s_cor, list) else [s_cor],
            audit_date=r.audit_date
        ))
    return out

@router.post("/audit-document/{document_id}", response_model=ComplianceResultOut)
def run_document_audit(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(safety_officer_or_auditor)
):
    """Manually trigger a compliance audit on a document using the compliance agent."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found."
        )
        
    try:
        res = compliance_agent.audit_document(db, document_id, auditor_id=current_user.id)
        m_req = res.missing_requirements or []
        r_act = res.recommended_actions or []
        s_cor = res.suggested_corrections or []
        
        return ComplianceResultOut(
            id=res.id,
            document_id=res.document_id,
            regulation_name=res.regulation_name,
            compliance_score=res.compliance_score,
            missing_requirements=m_req if isinstance(m_req, list) else [m_req],
            recommended_actions=r_act if isinstance(r_act, list) else [r_act],
            risk_level=res.risk_level or "Medium",
            suggested_corrections=s_cor if isinstance(s_cor, list) else [s_cor],
            audit_date=res.audit_date
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Compliance check failed: {str(e)}"
        )

@router.get("/audits", response_model=List[AuditRecordOut])
def get_audit_records(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve checklist logs of administrative plant audits."""
    records = db.query(AuditRecord).order_by(AuditRecord.date.desc()).all()
    return records

@router.post("/audits", response_model=AuditRecordOut, status_code=status.HTTP_201_CREATED)
def create_audit_record(
    record_in: AuditRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(safety_officer_or_auditor)
):
    """Log a new compliance audit report for administrative review."""
    record = AuditRecord(
        title=record_in.title,
        description=record_in.description,
        status=record_in.status,
        findings=record_in.findings,
        auditor_id=current_user.id
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
