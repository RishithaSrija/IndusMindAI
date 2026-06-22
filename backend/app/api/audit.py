from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import io
from typing import Optional

from ..database.connection import get_db
from ..services.audit_service import audit_service
from ..api.auth import get_current_user, User

router = APIRouter(prefix="/audit", tags=["Audit Intelligence Engine"])

@router.get("/readiness")
def get_audit_readiness(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve dynamic audit readiness evaluation scoring and compliance gaps index."""
    return audit_service.calculate_readiness_score(db)

@router.get("/export")
def export_evidence_bundle(
    equipment_id: Optional[int] = Query(None, description="Scope filter by Equipment ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Compile and download a comprehensive operational compliance evidence bundle text file."""
    try:
        content = audit_service.collect_evidence_bundle(db, equipment_id)
        buffer = io.BytesIO(content.encode('utf-8'))
        filename = f"indusmind_audit_evidence_{datetime.datetime.utcnow().strftime('%Y%m%d')}.txt"
        
        headers = {
            'Content-Disposition': f'attachment; filename="{filename}"'
        }
        return StreamingResponse(buffer, media_type="text/plain", headers=headers)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

# Ensure datetime is imported
import datetime
from typing import Optional
