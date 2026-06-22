import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float, JSON, Boolean
from sqlalchemy.orm import relationship
from .connection import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, index=True, nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="engineer")  # admin, engineer, safety_officer, auditor
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # Relationships
    maintenance_records = relationship("MaintenanceRecord", back_populates="engineer", foreign_keys="[MaintenanceRecord.engineer_id]")
    incidents = relationship("Incident", back_populates="engineer", foreign_keys="[Incident.engineer_id]")
    compliance_results = relationship("ComplianceResult", back_populates="auditor", foreign_keys="[ComplianceResult.auditor_id]")
    audit_records = relationship("AuditRecord", back_populates="auditor", foreign_keys="[AuditRecord.auditor_id]")
    chats = relationship("ChatHistory", back_populates="user")

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)  # pdf, docx, xlsx, image
    storage_path = Column(String(512), nullable=False)
    processed_status = Column(String(50), default="pending")  # pending, processing, completed, failed
    upload_date = Column(DateTime, default=datetime.datetime.utcnow)
    raw_text = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    metadata_json = Column(JSON, nullable=True)  # File size, classification, custom attributes
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    compliance_results = relationship("ComplianceResult", back_populates="document", cascade="all, delete-orphan")

class Entity(Base):
    __tablename__ = "entities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), index=True, nullable=False)
    type = Column(String(100), nullable=False)  # Equipment, Person, Incident, Regulation, Document, Parameter, Date
    metadata_json = Column(JSON, nullable=True)  # Attributes like serial numbers, descriptions

    # Relationships
    graph_nodes = relationship("KnowledgeGraphNode", back_populates="entity", cascade="all, delete-orphan")

class Relationship(Base):
    __tablename__ = "relationships"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("entities.id", ondelete="CASCADE"), nullable=False)
    target_id = Column(Integer, ForeignKey("entities.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(100), nullable=False)  # referenced_in, maintained_by, caused_incident, governed_by, linked_to
    weight = Column(Float, default=1.0)
    description = Column(Text, nullable=True)

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), index=True, nullable=False)
    description = Column(Text, nullable=False)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    severity = Column(String(50), default="Medium")  # Low, Medium, High, Critical
    status = Column(String(50), default="Open")  # Open, Investigating, Resolved
    equipment_id = Column(Integer, ForeignKey("entities.id", ondelete="SET NULL"), nullable=True)
    engineer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    root_cause = Column(Text, nullable=True)
    preventive_actions = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    engineer = relationship("User", back_populates="incidents", foreign_keys=[engineer_id])
    equipment = relationship("Entity", foreign_keys=[equipment_id])

class MaintenanceRecord(Base):
    __tablename__ = "maintenance_records"

    id = Column(Integer, primary_key=True, index=True)
    equipment_id = Column(Integer, ForeignKey("entities.id", ondelete="CASCADE"), nullable=False)
    engineer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    maintenance_type = Column(String(100), nullable=False)  # Preventive, Corrective, Routine, Breakdown
    findings = Column(Text, nullable=False)
    actions_taken = Column(Text, nullable=False)
    cost = Column(Float, default=0.0)
    risk_score = Column(Float, default=0.0)  # Risk probability score between 0.0 and 100.0
    next_maintenance_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    engineer = relationship("User", back_populates="maintenance_records", foreign_keys=[engineer_id])
    equipment = relationship("Entity", foreign_keys=[equipment_id])

class ComplianceResult(Base):
    __tablename__ = "compliance_results"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    regulation_name = Column(String(150), nullable=False)  # Factory Act, OISD, PESO, ISO 9001, ISO 45001
    compliance_score = Column(Float, default=0.0)  # Percentage compliance
    missing_requirements = Column(JSON, nullable=True)  # List of identified gaps
    recommended_actions = Column(JSON, nullable=True)  # Remedial actions
    risk_level = Column(String(50), nullable=True)  # Low, Medium, High, Critical
    suggested_corrections = Column(JSON, nullable=True)  # Suggested corrections list
    auditor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    audit_date = Column(DateTime, default=datetime.datetime.utcnow)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    document = relationship("Document", back_populates="compliance_results")
    auditor = relationship("User", back_populates="compliance_results")


class AuditRecord(Base):
    __tablename__ = "audit_records"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    date = Column(DateTime, default=datetime.datetime.utcnow)
    auditor_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(50), default="Pending")  # Passed, Failed, Actions Required
    findings = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    auditor = relationship("User", back_populates="audit_records")

class KnowledgeGraphNode(Base):
    __tablename__ = "knowledge_graph_nodes"

    id = Column(Integer, primary_key=True, index=True)
    entity_id = Column(Integer, ForeignKey("entities.id", ondelete="CASCADE"), unique=True, nullable=False)
    label = Column(String(255), nullable=False)
    properties_json = Column(JSON, nullable=True)

    entity = relationship("Entity", back_populates="graph_nodes")

class KnowledgeGraphEdge(Base):
    __tablename__ = "knowledge_graph_edges"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("knowledge_graph_nodes.id", ondelete="CASCADE"), nullable=False)
    target_id = Column(Integer, ForeignKey("knowledge_graph_nodes.id", ondelete="CASCADE"), nullable=False)
    relation_type = Column(String(100), nullable=False)
    properties_json = Column(JSON, nullable=True)

    source_node = relationship("KnowledgeGraphNode", foreign_keys=[source_id])
    target_node = relationship("KnowledgeGraphNode", foreign_keys=[target_id])

class ChatHistory(Base):
    __tablename__ = "chat_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    message = Column(Text, nullable=False)
    response = Column(Text, nullable=False)
    sources_json = Column(JSON, nullable=True)  # List of referenced document IDs, files, page numbers, text snippets
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="chats")

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(100), nullable=False)  # Compliance, Maintenance, Incident, Knowledge, Risk
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Settings(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True)
    gemini_api_key = Column(String(255), nullable=True)
    ocr_settings = Column(JSON, nullable=True)
    compliance_rules = Column(JSON, nullable=True)
    user_roles = Column(JSON, nullable=True)
    system_preferences = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
