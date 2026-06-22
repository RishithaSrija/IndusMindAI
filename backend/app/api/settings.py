from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database.connection import get_db
from ..database.models import Settings
from ..schemas.schemas import SettingsOut, SettingsUpdate
from ..api.auth import get_current_user, User

router = APIRouter(prefix="/settings", tags=["System Settings"])

@router.get("", response_model=SettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve system settings."""
    settings_obj = db.query(Settings).first()
    if not settings_obj:
        # Create default settings
        settings_obj = Settings(
            gemini_api_key="PERSISTED_ENVIRONMENT_KEY",
            ocr_settings={"engine": "pytesseract", "auto_rotate": True, "languages": ["eng"]},
            compliance_rules={"checks": ["Factory Act Section 21", "OISD-118", "PESO Rules", "ISO 45001", "ISO 9001"]},
            user_roles={"roles": ["admin", "engineer", "safety_officer", "auditor"]},
            system_preferences={"theme": "dark", "voice_rate": 1.0, "auto_analyze": True}
        )
        db.add(settings_obj)
        db.commit()
        db.refresh(settings_obj)
        
    return settings_obj

@router.put("", response_model=SettingsOut)
def update_settings(
    settings_in: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update settings parameters."""
    # Ensure current user is an admin or auditor to modify settings
    if current_user.role not in ["admin", "auditor"]:
        raise HTTPException(status_code=403, detail="Unauthorized to change system settings")
        
    settings_obj = db.query(Settings).first()
    if not settings_obj:
        settings_obj = Settings()
        db.add(settings_obj)

    if settings_in.gemini_api_key is not None:
        settings_obj.gemini_api_key = settings_in.gemini_api_key
    if settings_in.ocr_settings is not None:
        settings_obj.ocr_settings = settings_in.ocr_settings
    if settings_in.compliance_rules is not None:
        settings_obj.compliance_rules = settings_in.compliance_rules
    if settings_in.user_roles is not None:
        settings_obj.user_roles = settings_in.user_roles
    if settings_in.system_preferences is not None:
        settings_obj.system_preferences = settings_in.system_preferences

    db.commit()
    db.refresh(settings_obj)
    return settings_obj
