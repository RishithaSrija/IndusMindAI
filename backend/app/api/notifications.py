from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import Notification
from ..schemas.schemas import NotificationOut
from ..api.auth import get_current_user, User

router = APIRouter(prefix="/notifications", tags=["Notification Center"])

@router.get("", response_model=List[NotificationOut])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all recent notifications/alerts."""
    # Ensure there are at least some mock alerts if none exist
    count = db.query(Notification).count()
    if count == 0:
        # Create some default alerts
        alerts = [
            Notification(title="Compliance Alert: ISO Audit Pending", message="Clause 8.1 calibration checks are due for Boiler B12.", type="Compliance"),
            Notification(title="Maintenance Alert: Centrifugal Pump P101 Risk High", message="Vibration metrics indicate potential bearing fatigue.", type="Maintenance"),
            Notification(title="Incident Alert: Flange Gas snift", message="Methane gas alarm activated in Station B near Compressor C101.", type="Incident"),
            Notification(title="Risk Alert: Exchanger E303 Overheat", message="Temperature levels near critical threshold on Process Cooling Loop Alpha.", type="Risk"),
            Notification(title="Knowledge Alert: LOTO Procedure update", message="Revised lock out tag out procedures uploaded for Boiler B12.", type="Knowledge")
        ]
        db.add_all(alerts)
        db.commit()

    return db.query(Notification).order_by(Notification.created_at.desc()).limit(50).all()

@router.put("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark a notification as read."""
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    db.commit()
    return None

@router.post("", response_model=NotificationOut, status_code=status.HTTP_201_CREATED)
def create_notification(
    title: str,
    message: str,
    alert_type: str, # Compliance, Maintenance, Incident, Knowledge, Risk
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Manually post a new notification."""
    notif = Notification(
        title=title,
        message=message,
        type=alert_type,
        is_read=False
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif
