import json
import logging
from typing import TypedDict, List, Dict, Any
from sqlalchemy.orm import Session
from langgraph.graph import StateGraph, END

from ..services.llm_service import llm_service
from ..services.rag_service import rag_service
from .copilot_agent import copilot_agent
from .compliance_agent import compliance_agent
from .maintenance_agent import maintenance_agent
from .lessons_agent import lessons_agent
from ..database.models import Entity, Incident, MaintenanceRecord, ComplianceResult, Document
from ..database.connection import SessionLocal

logger = logging.getLogger("indusmind.query_orchestrator")

class QueryState(TypedDict):
    query: str
    user_id: int
    chat_history: List[Dict[str, str]]
    active_agents: List[str]
    current_agent_idx: int
    shared_context: Dict[str, Any]
    confidence_score: float
    evidence_count: int
    source_documents: List[str]
    generated_answer: str

# 1. Intent Classifier & Agent Router Node
def classify_intent_node(state: QueryState) -> QueryState:
    query = state["query"]
    prompt = f"""
    You are the brain of an industrial intelligence command center. Review the user's operational query and select ALL relevant specialized sub-agents that must collaborate to answer it.
    
    Sub-Agents:
    - 'compliance': Focuses on regulations, Factory Act, OISD, PESO, ISO, compliance results, audits.
    - 'maintenance': Focuses on equipment health, repair logs, maintenance frequency, root cause analysis (RCA).
    - 'lessons': Focuses on historical incidents, near-misses, recurring failure clusters, proactive alerts.
    - 'graph': Focuses on relational connections, engineers linked to assets, documents linked to incidents.
    - 'copilot': General procedures, standard operating instructions, and procedural documents.

    Determine which of these agents should execute in sequence. Return the list of agent keys in order of dependency. For example:
    - If the user asks about "compressor failures and compliance risks", return: ["maintenance", "compliance", "lessons"]
    - If the user asks about "who is assigned to pump P101 maintenance", return: ["graph", "maintenance"]
    
    Query: "{query}"

    Respond ONLY with a valid JSON array of strings containing the relevant keys (one or more of: compliance, maintenance, lessons, graph, copilot). Do not include markdown blocks or any other explanation.
    """
    
    try:
        resp_str = llm_service.query(prompt, system_instruction="You are an industrial orchestrator router.", max_tokens=100)
        # Handle cases where markdown is returned
        if "```" in resp_str:
            resp_str = resp_str.replace("```json", "").replace("```", "").strip()
        active_list = json.loads(resp_str)
        if not isinstance(active_list, list) or len(active_list) == 0:
            active_list = ["copilot"]
    except Exception as e:
        logger.error(f"Agent routing classification failed: {e}. Defaulting to copilot.")
        active_list = ["copilot"]
        
    logger.info(f"Collaborating agents: {active_list} for query: '{query}'")
    state["active_agents"] = active_list
    state["current_agent_idx"] = 0
    state["shared_context"] = {}
    return state

# 2. Collaborative Sub-Agent Nodes

def copilot_node(state: QueryState) -> QueryState:
    db = SessionLocal()
    try:
        logger.info("[Collaborator Node: Copilot] running...")
        chat_resp = copilot_agent.answer_query(db, state["user_id"], state["query"], state["chat_history"])
        state["shared_context"]["copilot"] = {
            "answer": chat_resp.answer,
            "confidence": chat_resp.confidence_score,
            "sources": chat_resp.related_documents
        }
    except Exception as e:
        logger.error(f"Copilot Node Error: {e}")
        state["shared_context"]["copilot"] = {"error": str(e)}
    finally:
        db.close()
    state["current_agent_idx"] += 1
    return state

def compliance_node(state: QueryState) -> QueryState:
    db = SessionLocal()
    try:
        logger.info("[Collaborator Node: Compliance] running...")
        search_results = rag_service.search(state["query"], top_k=3)
        context = "\n".join([f"[{r['filename']}] {r['snippet']}" for r in search_results])
        
        results = db.query(ComplianceResult).all()
        summary_results = []
        for r in results[:4]:
            summary_results.append({
                "regulation": r.regulation_name,
                "score": r.compliance_score,
                "risk": r.risk_level,
                "missing": r.missing_requirements
            })
            
        # Exchange findings from previous nodes if present
        maint_findings = state["shared_context"].get("maintenance", {})
        
        prompt = f"""
        Inspect compliance regulations context.
        
        Regulations Context:
        {context}
        
        Current Audit Records:
        {json.dumps(summary_results)}
        
        Adjacent Maintenance findings (shared context):
        {json.dumps(maint_findings)}
        
        Query:
        {state["query"]}
        
        Provide a compliance summary JSON:
        {{
            "findings": "regulatory findings detailing compliance gaps and audits context",
            "score": float (0-100),
            "sources": ["string (regulatory standard names)"]
        }}
        Do NOT include markdown blocks.
        """
        resp_str = llm_service.query(prompt, system_instruction="You are a compliance agent node.", json_mode=True)
        res_json = json.loads(resp_str)
        state["shared_context"]["compliance"] = res_json
    except Exception as e:
        logger.error(f"Compliance Node Error: {e}")
        state["shared_context"]["compliance"] = {"error": str(e)}
    finally:
        db.close()
    state["current_agent_idx"] += 1
    return state

def maintenance_node(state: QueryState) -> QueryState:
    db = SessionLocal()
    try:
        logger.info("[Collaborator Node: Maintenance] running...")
        assets = db.query(Entity).filter(Entity.type == "Equipment").all()
        assets_list = []
        for a in assets:
            metrics = maintenance_agent.calculate_health_metrics(db, a.id)
            assets_list.append({
                "id": a.id,
                "name": a.name,
                "health": metrics["health_score"],
                "risk": metrics["risk_score"]
            })
            
        prompt = f"""
        Audit equipment health conditions matching query requirements.
        
        Assets register health:
        {json.dumps(assets_list)}
        
        Query:
        {state["query"]}
        
        Provide maintenance analysis JSON:
        {{
            "findings": "asset breakdown logs and preventive calibration findings",
            "score": float (0-100),
            "sources": ["string (equipment names)"]
        }}
        Do NOT include markdown blocks.
        """
        resp_str = llm_service.query(prompt, system_instruction="You are a reliability engineer agent node.", json_mode=True)
        res_json = json.loads(resp_str)
        state["shared_context"]["maintenance"] = res_json
    except Exception as e:
        logger.error(f"Maintenance Node Error: {e}")
        state["shared_context"]["maintenance"] = {"error": str(e)}
    finally:
        db.close()
    state["current_agent_idx"] += 1
    return state

def lessons_node(state: QueryState) -> QueryState:
    db = SessionLocal()
    try:
        logger.info("[Collaborator Node: Lessons] running...")
        analysis = lessons_agent.analyze_incidents(db)
        
        # Read shared findings from maintenance node to trace patterns
        maint_findings = state["shared_context"].get("maintenance", {})
        
        prompt = f"""
        Trace repeating failure logs and proactive warn listings matching query context.
        
        Historical clusters detected:
        {analysis.pattern_detected}
        
        Proactive Warnings signature:
        {json.dumps(analysis.proactive_alerts)}
        
        Current Maintenance status (shared context):
        {json.dumps(maint_findings)}
        
        Query:
        {state["query"]}
        
        Provide failure intelligence JSON:
        {{
            "findings": "repeating pattern alerts and root causes summaries",
            "score": float (0-100),
            "sources": ["Incident Logs Database"]
        }}
        Do NOT include markdown blocks.
        """
        resp_str = llm_service.query(prompt, system_instruction="You are a safety officer incident agent node.", json_mode=True)
        res_json = json.loads(resp_str)
        
        # Merge lessons learned proactive alerts
        res_json["alerts"] = analysis.proactive_alerts
        state["shared_context"]["lessons"] = res_json
    except Exception as e:
        logger.error(f"Lessons Node Error: {e}")
        state["shared_context"]["lessons"] = {"error": str(e)}
    finally:
        db.close()
    state["current_agent_idx"] += 1
    return state

def graph_node(state: QueryState) -> QueryState:
    db = SessionLocal()
    try:
        logger.info("[Collaborator Node: Graph] running...")
        from ..services.graph_service import graph_service
        gdata = graph_service.get_graph_data(db)
        
        nodes_str = ", ".join([f"{n.label} ({n.type})" for n in gdata.nodes[:10]])
        edges_str = ", ".join([f"{e.source} --({e.type})--> {e.target}" for e in gdata.edges[:10]])
        
        prompt = f"""
        Explore knowledge graph dependencies matching query.
        
        Graph Summary:
        Sample Node Labels: {nodes_str}
        Sample Edges: {edges_str}
        
        Query:
        {state["query"]}
        
        Provide graph schema query analysis JSON:
        {{
            "findings": "explains connectivity and relationships of target machinery node",
            "score": float (0-100),
            "sources": ["Industrial Knowledge Graph"]
        }}
        Do NOT include markdown blocks.
        """
        resp_str = llm_service.query(prompt, system_instruction="You are a graph node specialist agent.", json_mode=True)
        res_json = json.loads(resp_str)
        state["shared_context"]["graph"] = res_json
    except Exception as e:
        logger.error(f"Graph Node Error: {e}")
        state["shared_context"]["graph"] = {"error": str(e)}
    finally:
        db.close()
    state["current_agent_idx"] += 1
    return state

# 3. Consolidation & Synthesizer Node
def synthesizer_node(state: QueryState) -> QueryState:
    """Takes all shared findings from sub-agents and compiles a unified, final operations RAG answer."""
    logger.info("[Consolidation Node: Synthesizer] merging agent findings...")
    
    prompt = f"""
    You are the Senior Executive Operations Assistant. Synthesize findings from the collaborative sub-agents into a unified, professional answer for the user query.
    
    User Query:
    "{state["query"]}"
    
    Collaborative Agent Findings (Shared Context):
    {json.dumps(state["shared_context"])}
    
    Synthesize this information clearly. If the lessons learned node provided proactive safety alerts, incorporate them exactly under a '**Proactive Safety Alerts:**' header.
    
    Provide your response in valid JSON matching this schema:
    {{
        "answer": "string (comprehensive synthesis citing specific documents, incidents, and equipment)",
        "confidence_score": float (0.0 to 100.0, evaluating how well the collaborated evidence supports the answer)
    }}
    Do NOT include markdown blocks.
    """
    
    try:
        resp_str = llm_service.query(prompt, system_instruction="You are an industrial synthesis consolidator.", json_mode=True)
        res_json = json.loads(resp_str)
        
        state["generated_answer"] = res_json.get("answer", "")
        state["confidence_score"] = res_json.get("confidence_score", 85.0)
    except Exception as e:
        logger.error(f"Synthesizer failed: {e}")
        state["generated_answer"] = "Failed to synthesize collaborated findings. Please check active logs."
        state["confidence_score"] = 40.0
        
    # Aggregate source documents from shared context
    sources = []
    for agent_data in state["shared_context"].values():
        if isinstance(agent_data, dict) and "sources" in agent_data:
            sources.extend(agent_data["sources"])
            
    state["source_documents"] = list(set(sources)) if sources else ["Operations Log"]
    state["evidence_count"] = len(state["source_documents"])
    return state

# 4. Routing condition
def route_to_next(state: QueryState) -> str:
    active = state["active_agents"]
    idx = state["current_agent_idx"]
    if idx < len(active):
        next_agent = active[idx]
        logger.info(f"[Orchestrator Route] Directing loop to sub-agent: '{next_agent}' (index: {idx}/{len(active)})")
        return next_agent
    logger.info("[Orchestrator Route] Chaining to 'synthesizer' node.")
    return "synthesizer"

# Build LangGraph StateGraph
workflow = StateGraph(QueryState)
workflow.add_node("classify", classify_intent_node)
workflow.add_node("copilot", copilot_node)
workflow.add_node("compliance", compliance_node)
workflow.add_node("maintenance", maintenance_node)
workflow.add_node("lessons", lessons_node)
workflow.add_node("graph", graph_node)
workflow.add_node("synthesizer", synthesizer_node)

workflow.set_entry_point("classify")

# Add conditional edges to loop through requested agents
workflow.add_conditional_edges(
    "classify",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)
# Loop pathways
workflow.add_conditional_edges(
    "copilot",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)
workflow.add_conditional_edges(
    "compliance",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)
workflow.add_conditional_edges(
    "maintenance",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)
workflow.add_conditional_edges(
    "lessons",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)
workflow.add_conditional_edges(
    "graph",
    route_to_next,
    {
        "copilot": "copilot",
        "compliance": "compliance",
        "maintenance": "maintenance",
        "lessons": "lessons",
        "graph": "graph",
        "synthesizer": "synthesizer"
    }
)

workflow.add_edge("synthesizer", END)

query_orchestrator_graph = workflow.compile()

class QueryOrchestrator:
    def route_query(self, user_id: int, query: str, chat_history: list = None) -> Dict[str, Any]:
        initial_state = QueryState(
            query=query,
            user_id=user_id,
            chat_history=chat_history or [],
            active_agents=[],
            current_agent_idx=0,
            shared_context={},
            confidence_score=0.0,
            evidence_count=0,
            source_documents=[],
            generated_answer=""
        )
        try:
            final_state = query_orchestrator_graph.invoke(initial_state)
            return {
                "confidence_score": final_state.get("confidence_score", 0.0),
                "evidence_count": final_state.get("evidence_count", 0),
                "source_documents": final_state.get("source_documents", []),
                "generated_answer": final_state.get("generated_answer", "")
            }
        except Exception as e:
            logger.error(f"LangGraph multi-agent routing crashed: {e}")
            return {
                "confidence_score": 0.0,
                "evidence_count": 0,
                "source_documents": [],
                "generated_answer": f"Command Center error in routing: {str(e)}"
            }

query_orchestrator = QueryOrchestrator()
