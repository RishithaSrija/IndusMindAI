from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from typing import List

from ..database.connection import get_db
from ..database.models import ChatHistory
from ..schemas.schemas import ChatQuery, ChatResponse, OrchestratedChatResponse
from ..api.auth import get_current_user, User
from ..agents.copilot_agent import copilot_agent
from ..agents.query_orchestrator import query_orchestrator

router = APIRouter(prefix="/chat", tags=["AI Copilot Chat"])

@router.post("/orchestrate", response_model=OrchestratedChatResponse)
def query_orchestrator_endpoint(
    query_in: ChatQuery,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Query the LangGraph central orchestrator which routes and standardizes the response."""
    history_records = db.query(ChatHistory).filter(ChatHistory.user_id == current_user.id)\
        .order_by(ChatHistory.timestamp.asc()).limit(5).all()
        
    chat_history_list = []
    for h in history_records:
        chat_history_list.append({
            "user": h.message,
            "assistant": h.response
        })

    result = query_orchestrator.route_query(current_user.id, query_in.message, chat_history_list)
    
    # Save search results to DB (as a generic ChatHistory log)
    chat_log = ChatHistory(
        user_id=current_user.id,
        message=query_in.message,
        response=result["generated_answer"],
        sources_json={"source_documents": result["source_documents"], "confidence_score": result["confidence_score"]}
    )
    db.add(chat_log)
    db.commit()
    
    return result

@router.post("", response_model=ChatResponse)
def query_copilot(
    query_in: ChatQuery,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Query the AI Copilot. Merges documentation chunks and answers using Gemini RAG."""
    # 1. Fetch recent chat history for context
    history_records = db.query(ChatHistory).filter(ChatHistory.user_id == current_user.id)\
        .order_by(ChatHistory.timestamp.asc()).limit(5).all()
        
    chat_history_list = []
    for h in history_records:
        chat_history_list.append({
            "user": h.message,
            "assistant": h.response
        })

    # 2. Run copilot agent
    result = copilot_agent.answer_query(db, current_user.id, query_in.message, chat_history_list)
    
    # Convert citations metadata to serializable dict list
    sources_serializable = []
    for src in result.sources:
        sources_serializable.append({
            "document_name": src.document_name,
            "page_number": src.page_number,
            "relevant_chunk": src.relevant_chunk,
            "confidence_pct": src.confidence_pct
        })

    # 3. Log query to database
    chat_log = ChatHistory(
        user_id=current_user.id,
        message=query_in.message,
        response=result.answer,
        sources_json=sources_serializable
    )
    db.add(chat_log)
    db.commit()
    
    return result

@router.get("/history", response_model=List[dict])
def get_chat_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Retrieve full conversational logs of current user."""
    history = db.query(ChatHistory).filter(ChatHistory.user_id == current_user.id)\
        .order_by(ChatHistory.timestamp.desc()).limit(30).all()
        
    return [
        {
            "id": h.id,
            "message": h.message,
            "response": h.response,
            "sources": h.sources_json or [],
            "timestamp": h.timestamp
        }
        for h in history
    ]

@router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Clear chat conversations of the logged-in user."""
    db.query(ChatHistory).filter(ChatHistory.user_id == current_user.id).delete()
    db.commit()
    return None
