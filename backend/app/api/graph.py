from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..services.graph_service import graph_service
from ..services.graph_analytics import graph_analytics
from ..api.auth import get_current_user, User

router = APIRouter(prefix="/graph", tags=["Knowledge Graph System"])

@router.get("/data")
def get_graph_data(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Fetch structured nodes and edges with NetworkX layout positioning for React Flow visualization."""
    return graph_service.get_react_flow_data(db)

@router.get("/query")
def query_graph(
    query: str = Query(..., description="Natural language question targeting relationship matches"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Execute rule-based graph query traversal checks."""
    return graph_analytics.run_graph_query(db, query)

@router.get("/insights")
def get_graph_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Fetch automatic topological metadata insights and clusters warnings."""
    return graph_analytics.generate_graph_insights(db)

@router.get("/impact")
def get_impact_analysis(
    entity_id: int = Query(..., description="Entity ID to analyze downstream failure impact of"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Analyze which standard manuals, personnel, and sub-components are impacted if this asset fails."""
    return graph_analytics.impact_analysis(db, entity_id)

@router.get("/dependencies")
def get_dependencies_map(
    entity_id: int = Query(..., description="Target entity ID to map direct and 2nd degree links"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all connected entities up to 2 degrees of separation for focused subgraph visualization."""
    return graph_analytics.dependency_mapping(db, entity_id)

@router.get("/path")
def find_root_cause_path(
    start: str = Query(..., description="Start entity name"),
    target: str = Query(..., description="Target entity name"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Trace relationship path chains between two nodes."""
    return graph_analytics.find_root_cause_paths(db, start, target)
