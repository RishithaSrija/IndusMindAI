from pydantic import BaseModel, EmailStr, Field
from typing import List, Dict, Any, Optional
from datetime import datetime

# --- Auth Schemas ---
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: str = Field("engineer", description="admin, engineer, safety_officer, auditor")

class UserLogin(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    email: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None


# --- Document Schemas ---
class DocumentOut(BaseModel):
    id: int
    filename: str
    file_type: str
    processed_status: str
    upload_date: datetime
    summary: Optional[str] = None

    class Config:
        from_attributes = True

class DocumentDetailOut(DocumentOut):
    raw_text: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True


# --- Chat/Copilot Schemas ---
class ChatQuery(BaseModel):
    message: str

class Citation(BaseModel):
    document_name: str
    page_number: int
    relevant_chunk: str
    confidence_pct: float

class ChatResponse(BaseModel):
    answer: str
    confidence_score: float
    sources: List[Citation]
    related_documents: List[str]


# --- Compliance Schemas ---
class ComplianceResultOut(BaseModel):
    id: int
    document_id: int
    regulation_name: str
    compliance_score: float
    missing_requirements: List[str]
    recommended_actions: List[str]
    risk_level: Optional[str] = None
    suggested_corrections: Optional[List[str]] = None
    audit_date: datetime

    class Config:
        from_attributes = True

class AuditRecordCreate(BaseModel):
    title: str
    description: Optional[str] = None
    status: str = "Pending"  # Passed, Failed, Actions Required
    findings: Optional[str] = None

class AuditRecordOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    date: datetime
    auditor_id: Optional[int] = None
    status: str
    findings: Optional[str] = None

    class Config:
        from_attributes = True


# --- Maintenance & RCA Schemas ---
class MaintenanceCreate(BaseModel):
    equipment_name: str  # Translates to database entities
    maintenance_type: str
    findings: str
    actions_taken: str
    cost: float = 0.0

class MaintenanceOut(BaseModel):
    id: int
    equipment_id: int
    equipment_name: str
    engineer_id: Optional[int] = None
    engineer_name: Optional[str] = None
    date: datetime
    maintenance_type: str
    findings: str
    actions_taken: str
    cost: float
    risk_score: float
    health_score: Optional[float] = 100.0
    failure_probability: Optional[float] = 0.0
    suggested_maintenance_actions: Optional[List[str]] = None
    next_maintenance_date: Optional[datetime] = None

    class Config:
        from_attributes = True

class RCARequest(BaseModel):
    equipment_id: int
    failure_description: str

class RCAResponse(BaseModel):
    likely_root_cause: str
    contributing_factors: str
    recommended_actions: List[str]
    related_incidents: List[str]



# --- Lessons Learned Schemas ---
class IncidentCreate(BaseModel):
    title: str
    description: str
    severity: str = "Medium"  # Low, Medium, High, Critical
    equipment_name: str

class IncidentOut(BaseModel):
    id: int
    title: str
    description: str
    date: datetime
    severity: str
    status: str
    equipment_id: Optional[int] = None
    equipment_name: Optional[str] = None
    engineer_id: Optional[int] = None
    root_cause: Optional[str] = None
    preventive_actions: Optional[str] = None

    class Config:
        from_attributes = True

class LessonsAnalysis(BaseModel):
    pattern_detected: str
    recurring_issue_analysis: str
    preventive_recommendations: List[str]
    proactive_alerts: List[str]


# --- Knowledge Graph Schemas ---
class GraphNode(BaseModel):
    id: str
    label: str
    type: str  # Equipment, Person, Incident, Regulation, Document
    properties: Dict[str, Any]

class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    type: str  # referenced_in, maintained_by, caused_incident, governed_by, linked_to
    label: str
    properties: Dict[str, Any]

class GraphData(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]

class OrchestratedChatResponse(BaseModel):
    confidence_score: float
    evidence_count: int
    source_documents: List[str]
    generated_answer: str

class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True

class SettingsOut(BaseModel):
    id: int
    gemini_api_key: Optional[str] = None
    ocr_settings: Optional[Dict[str, Any]] = None
    compliance_rules: Optional[Dict[str, Any]] = None
    user_roles: Optional[Dict[str, Any]] = None
    system_preferences: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SettingsUpdate(BaseModel):
    gemini_api_key: Optional[str] = None
    ocr_settings: Optional[Dict[str, Any]] = None
    compliance_rules: Optional[Dict[str, Any]] = None
    user_roles: Optional[Dict[str, Any]] = None
    system_preferences: Optional[Dict[str, Any]] = None
