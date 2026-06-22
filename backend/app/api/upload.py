import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, status
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import Document
from ..schemas.schemas import DocumentOut, DocumentDetailOut
from ..api.auth import get_current_user, User
from ..agents.orchestrator_agent import orchestrator_agent

router = APIRouter(prefix="/documents", tags=["Document Upload & Library"])

UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_202_ACCEPTED)
def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload industrial document (PDF, DOCX, XLSX, images) and start background LangGraph ingestion."""
    # Check extension
    filename = file.filename
    ext = os.path.splitext(filename)[1].lower().strip(".")
    allowed_exts = {"pdf", "docx", "doc", "xlsx", "xls", "png", "jpg", "jpeg", "bmp", "txt", "csv"}
    
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type: {ext}. Allowed: {list(allowed_exts)}"
        )
        
    # Save file to disk
    file_id_name = f"doc_{int(os.urandom(4).hex(), 16)}_{filename}"
    file_path = os.path.join(UPLOAD_DIR, file_id_name)
    
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Register document in Database
    doc = Document(
        filename=filename,
        file_type=ext,
        storage_path=file_path,
        processed_status="pending"
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    
    # Spawn background task running LangGraph orchestrator
    background_tasks.add_task(
        orchestrator_agent.run_pipeline,
        document_id=doc.id,
        file_path=file_path,
        file_type=ext
    )
    
    return doc

@router.get("/library", response_model=List[DocumentOut])
def list_documents(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve all uploaded documents and processing states."""
    docs = db.query(Document).order_by(Document.upload_date.desc()).all()
    return docs

@router.get("/{document_id}", response_model=DocumentDetailOut)
def get_document_details(document_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve text, summary, status, and metadata of a specific document."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found."
        )
    return doc

@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Delete a document and its referenced local file."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found."
        )
        
    # Delete local file
    if os.path.exists(doc.storage_path):
        try:
            os.remove(doc.storage_path)
        except Exception as e:
            pass
            
    db.delete(doc)
    db.commit()
    return None
