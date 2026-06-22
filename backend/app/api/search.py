from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional

from ..database.connection import get_db
from ..services.industrial_search import industrial_search
from ..api.auth import get_current_user, User

router = APIRouter(prefix="/search", tags=["Industrial Search Engine"])

@router.get("")
def search_system(
    query: str = Query(..., description="Query terms to search across platform logs"),
    mode: str = Query("hybrid", description="Search mode: keyword, semantic, graph, hybrid"),
    entity_type: Optional[str] = Query(None, description="Filter: Equipment, Person, Incident, Regulation, Document"),
    doc_type: Optional[Optional[str]] = Query(None, description="Filter: pdf, docx, xlsx, image"),
    severity: Optional[str] = Query(None, description="Filter: Low, Medium, High, Critical"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Hybrid Search Engine. Combines database keyword matching, FAISS vector embeddings, and graph connections."""
    filters = {}
    if entity_type:
        filters["entity_type"] = entity_type
    if doc_type:
        filters["doc_type"] = doc_type
    if severity:
        filters["severity"] = severity
        
    results = industrial_search.hybrid_search(db, query, filters, mode)
    return results
