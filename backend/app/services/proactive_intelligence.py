import datetime
import logging
from sqlalchemy.orm import Session
from ..database.models import Entity, MaintenanceRecord, Incident, Notification, ComplianceResult

logger = logging.getLogger("indusmind.proactive_intelligence")

class ProactiveIntelligence:
    def scan_and_generate_alerts(self, db: Session) -> list:
        """Scan databases and append dynamic warnings into the Notification alerts register."""
        new_notifications = []
        today = datetime.datetime.utcnow()
        
        # 1. Scan for Overdue Maintenance
        assets = db.query(Entity).filter(Entity.type == "Equipment").all()
        for a in assets:
            recent_maint = db.query(MaintenanceRecord).filter(MaintenanceRecord.equipment_id == a.id)\
                .order_by(MaintenanceRecord.date.desc()).first()
            if recent_maint and recent_maint.next_maintenance_date and recent_maint.next_maintenance_date < today:
                title = f"Maintenance Overdue: {a.name}"
                exists = db.query(Notification).filter(Notification.title == title, Notification.is_read == False).first()
                if not exists:
                    notif = Notification(
                        title=title,
                        message=f"Scheduled maintenance date of {recent_maint.next_maintenance_date.strftime('%Y-%m-%d')} has passed. Recalibrate components immediately.",
                        type="Maintenance",
                        is_read=False
                    )
                    db.add(notif)
                    new_notifications.append(notif)
                    
        # 2. Scan for High Equipment Risk Index
        for a in assets:
            risk_score = a.metadata_json.get("last_risk_score", 0.0) if a.metadata_json else 0.0
            if risk_score > 60.0:
                title = f"Risk Warning: {a.name} Reliability Degraded"
                exists = db.query(Notification).filter(Notification.title == title, Notification.is_read == False).first()
                if not exists:
                    notif = Notification(
                        title=title,
                        message=f"Current risk index is {risk_score}%, exceeding warning thresholds. Secondary seal failure probability is high.",
                        type="Risk",
                        is_read=False
                    )
                    db.add(notif)
                    new_notifications.append(notif)
                    
        # 3. Scan for Compliance Violation Risk
        results = db.query(ComplianceResult).all()
        for r in results:
            if r.compliance_score < 80.0:
                title = f"Compliance Gap: {r.regulation_name}"
                exists = db.query(Notification).filter(Notification.title == title, Notification.is_read == False).first()
                if not exists:
                    notif = Notification(
                        title=title,
                        message=f"Audit compliance score is only {r.compliance_score}%. Missing: {', '.join(r.missing_requirements[:2]) if r.missing_requirements else 'Fencing checklist'}.",
                        type="Compliance",
                        is_read=False
                    )
                    db.add(notif)
                    new_notifications.append(notif)
                    
        if new_notifications:
            db.commit()
            logger.info(f"Proactive Intelligence scanned and created {len(new_notifications)} warnings.")
            
        return [n.title for n in new_notifications]

proactive_intelligence = ProactiveIntelligence()
