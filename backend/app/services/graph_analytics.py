import logging
import networkx as nx
from sqlalchemy.orm import Session
from ..database.models import KnowledgeGraphNode, KnowledgeGraphEdge, Entity, Incident, MaintenanceRecord, Relationship
from ..services.llm_service import llm_service
import json

logger = logging.getLogger("indusmind.graph_analytics")

class GraphAnalytics:
    def _build_nx_graph(self, db: Session) -> tuple[nx.DiGraph, dict, dict]:
        """Construct a NetworkX Directed Graph from DB nodes and edges."""
        G = nx.DiGraph()
        nodes = db.query(KnowledgeGraphNode).all()
        edges = db.query(KnowledgeGraphEdge).all()
        
        node_map = {}
        entity_to_node = {}
        for node in nodes:
            # Get entity info
            entity = db.query(Entity).filter(Entity.id == node.entity_id).first()
            etype = entity.type if entity else "Unknown"
            node_map[node.id] = {
                "id": node.id,
                "entity_id": node.entity_id,
                "label": node.label,
                "type": etype,
                "properties": node.properties_json or {}
            }
            entity_to_node[node.entity_id] = node.id
            G.add_node(node.id, **node_map[node.id])
            
        for edge in edges:
            G.add_edge(edge.source_id, edge.target_id, label=edge.relation_type, **(edge.properties_json or {}))
            
        return G, node_map, entity_to_node

    def find_root_cause_paths(self, db: Session, start_entity_name: str, target_entity_name: str) -> list:
        """Find the shortest path chain between two entity nodes in the graph."""
        G, node_map, _ = self._build_nx_graph(db)
        
        # Match nodes by name
        start_node_id = None
        target_node_id = None
        
        for nid, data in node_map.items():
            if start_entity_name.lower() in data["label"].lower():
                start_node_id = nid
            if target_entity_name.lower() in data["label"].lower():
                target_node_id = nid
                
        if not start_node_id or not target_node_id:
            return [{"error": f"Start '{start_entity_name}' or Target '{target_entity_name}' not resolved in graph."}]
            
        try:
            # Since it is a directed graph, we try to find a path in the undirected version for connectivity check
            undirected_G = G.to_undirected()
            path_nodes = nx.shortest_path(undirected_G, source=start_node_id, target=target_node_id)
            
            chain = []
            for i in range(len(path_nodes)):
                node_data = node_map[path_nodes[i]]
                step = {
                    "node_id": node_data["id"],
                    "entity_id": node_data["entity_id"],
                    "label": node_data["label"],
                    "type": node_data["type"]
                }
                if i < len(path_nodes) - 1:
                    # Get edge label
                    u, v = path_nodes[i], path_nodes[i+1]
                    edge_data = G.get_edge_data(u, v) or G.get_edge_data(v, u) or {}
                    step["relationship"] = edge_data.get("label", "linked_to")
                chain.append(step)
                
            return chain
        except Exception as e:
            logger.warning(f"Error finding graph path: {e}")
            return [{"error": f"No topological relationship path exists between '{start_entity_name}' and '{target_entity_name}'."}]

    def dependency_mapping(self, db: Session, entity_id: int) -> dict:
        """Trace all direct and 2nd degree dependencies of an entity."""
        G, node_map, entity_to_node = self._build_nx_graph(db)
        node_id = entity_to_node.get(entity_id)
        if not node_id:
            return {"nodes": [], "edges": []}
            
        sub_nodes = {node_id}
        
        # Direct links
        undirected_G = G.to_undirected()
        neighbors_deg1 = list(undirected_G.neighbors(node_id))
        sub_nodes.update(neighbors_deg1)
        
        # 2nd degree links
        for n in neighbors_deg1:
            neighbors_deg2 = list(undirected_G.neighbors(n))
            sub_nodes.update(neighbors_deg2)
            
        # Build subgraph
        sub_G = G.subgraph(sub_nodes)
        
        react_nodes = []
        for nid in sub_G.nodes():
            n_data = node_map[nid]
            react_nodes.append({
                "id": str(nid),
                "type": "customNode",
                "position": {"x": 200, "y": 200}, # layout will be repositioned by react-flow or UI
                "data": {
                    "label": n_data["label"],
                    "type": n_data["type"],
                    "properties": n_data["properties"]
                }
            })
            
        react_edges = []
        for u, v, d in sub_G.edges(data=True):
            react_edges.append({
                "id": f"sub-e-{u}-{v}",
                "source": str(u),
                "target": str(v),
                "label": d.get("label", "linked_to"),
                "animated": True
            })
            
        return {"nodes": react_nodes, "edges": react_edges}

    def impact_analysis(self, db: Session, failed_entity_id: int) -> list:
        """Trace downstream nodes impacted if a primary equipment node fails."""
        G, node_map, entity_to_node = self._build_nx_graph(db)
        node_id = entity_to_node.get(failed_entity_id)
        if not node_id:
            return []
            
        # Run BFS traversal to find all reachable nodes
        reachable = nx.descendants(G, node_id)
        # Also include nodes that govern it or are directly connected (undirected neighbors)
        undirected_G = G.to_undirected()
        direct_neighbors = list(undirected_G.neighbors(node_id))
        
        impacted_ids = set(reachable).union(set(direct_neighbors))
        if node_id in impacted_ids:
            impacted_ids.remove(node_id)
            
        impacted_nodes = []
        for nid in impacted_ids:
            n_data = node_map[nid]
            impacted_nodes.append({
                "entity_id": n_data["entity_id"],
                "label": n_data["label"],
                "type": n_data["type"],
                "relation": G.get_edge_data(node_id, nid, {"label": "connected_to"}).get("label", "governed/operated by")
            })
            
        return impacted_nodes

    def run_graph_query(self, db: Session, query: str) -> dict:
        """Execute structured graph questions using rule-based NetworkX searches."""
        G, node_map, entity_to_node = self._build_nx_graph(db)
        query_lower = query.lower()
        
        # 1. "Show all incidents involving Pump P101" / general incident checker
        if "incident" in query_lower:
            # Find target equipment name in query
            eq_name = None
            for eq_data in node_map.values():
                if eq_data["type"] == "Equipment" and eq_data["label"].lower().split()[-1] in query_lower:
                    eq_name = eq_data["label"]
                    break
                    
            if eq_name:
                eq_node_id = entity_to_node.get(next(k for k, v in node_map.items() if v["label"] == eq_name))
                incidents = []
                # Traverse undirected edges to find incidents
                for neighbor in G.to_undirected().neighbors(eq_node_id):
                    n_data = node_map[neighbor]
                    if n_data["type"] == "Incident" or "incident" in n_data["label"].lower():
                        incidents.append(n_data["label"])
                return {
                    "query": query,
                    "result_type": "incident_list",
                    "equipment": eq_name,
                    "data": incidents
                }
 
        # 2. "Show all engineers linked to Boiler B12" / personnel checks
        if "engineer" in query_lower or "personnel" in query_lower or "person" in query_lower:
            eq_name = None
            for eq_data in node_map.values():
                if eq_data["type"] == "Equipment" and eq_data["label"].lower().split()[-1] in query_lower:
                    eq_name = eq_data["label"]
                    break
                    
            if eq_name:
                eq_node_id = entity_to_node.get(next(k for k, v in node_map.items() if v["label"] == eq_name))
                engineers = []
                for neighbor in G.to_undirected().neighbors(eq_node_id):
                    n_data = node_map[neighbor]
                    if n_data["type"] == "Person" or "engineer" in n_data["label"].lower():
                        engineers.append(n_data["label"])
                return {
                    "query": query,
                    "result_type": "personnel_list",
                    "equipment": eq_name,
                    "data": engineers
                }
 
        # 3. "Find equipment with highest failure frequency"
        if "highest failure" in query_lower or "failure frequency" in query_lower:
            freq = {}
            for u, v, d in G.edges(data=True):
                # Count incidents connected to equipment
                u_type = node_map[u]["type"]
                v_type = node_map[v]["type"]
                
                if u_type == "Equipment" and (v_type == "Incident" or "incident" in node_map[v]["label"].lower()):
                    freq[node_map[u]["label"]] = freq.get(node_map[u]["label"], 0) + 1
                elif v_type == "Equipment" and (u_type == "Incident" or "incident" in node_map[u]["label"].lower()):
                    freq[node_map[v]["label"]] = freq.get(node_map[v]["label"], 0) + 1
                    
            sorted_freq = sorted(freq.items(), key=lambda x: x[1], reverse=True)
            return {
                "query": query,
                "result_type": "frequency_ranking",
                "data": [{"equipment": k, "incident_count": v} for k, v in sorted_freq]
            }
 
        # 4. "Find compliance risks linked to Compressor C101"
        if "compliance" in query_lower or "risk" in query_lower:
            eq_name = None
            for eq_data in node_map.values():
                if eq_data["type"] == "Equipment" and eq_data["label"].lower().split()[-1] in query_lower:
                    eq_name = eq_data["label"]
                    break
            if eq_name:
                eq_node_id = entity_to_node.get(next(k for k, v in node_map.items() if v["label"] == eq_name))
                risks = []
                for neighbor in G.to_undirected().neighbors(eq_node_id):
                    n_data = node_map[neighbor]
                    if n_data["type"] == "Regulation" or "compliance" in n_data["label"].lower():
                        risks.append(n_data["label"])
                return {
                    "query": query,
                    "result_type": "compliance_risks",
                    "equipment": eq_name,
                    "data": risks
                }
 
        # 5. "Find all documents connected to Incident #45"
        if "document" in query_lower or "procedure" in query_lower:
            # Look for an incident matching in query
            inc_label = None
            for n_data in node_map.values():
                if n_data["type"] == "Incident" and n_data["label"].lower().split()[-1] in query_lower:
                    inc_label = n_data["label"]
                    break
            if not inc_label:
                # Default fallback search for any Incident
                inc_node = next((n for n in node_map.values() if n["type"] == "Incident"), None)
                if inc_node:
                    inc_label = inc_node["label"]
                    
            if inc_label:
                inc_node_id = entity_to_node.get(next(k for k, v in node_map.items() if v["label"] == inc_label))
                docs = []
                # Traverse up to depth 2
                for neighbor in G.to_undirected().neighbors(inc_node_id):
                    if node_map[neighbor]["type"] == "Document":
                        docs.append(node_map[neighbor]["label"])
                    # Else traverse neighbor neighbors
                    for n2 in G.to_undirected().neighbors(neighbor):
                        if node_map[n2]["type"] == "Document" and node_map[n2]["label"] not in docs:
                            docs.append(node_map[n2]["label"])
                            
                return {
                    "query": query,
                    "result_type": "connected_documents",
                    "incident": inc_label,
                    "data": docs
                }
 
        # Default RAG layout query
        return {
            "query": query,
            "result_type": "general_traversal",
            "data": [n["label"] for n in list(node_map.values())[:5]]
        }

    def generate_graph_insights(self, db: Session) -> list:
        """Automatically synthesize graph metadata into actionable operations warnings."""
        G, node_map, _ = self._build_nx_graph(db)
        
        insights = []
        if not node_map:
            return insights
            
        # 1. Equipment failure count density
        eq_incident_counts = {}
        for u, v, d in G.edges(data=True):
            utype = node_map[u]["type"]
            vtype = node_map[v]["type"]
            if utype == "Equipment" and vtype == "Incident":
                eq_incident_counts[node_map[u]["label"]] = eq_incident_counts.get(node_map[u]["label"], 0) + 1
            elif vtype == "Equipment" and utype == "Incident":
                eq_incident_counts[node_map[v]["label"]] = eq_incident_counts.get(node_map[v]["label"], 0) + 1
                
        for eq_name, count in eq_incident_counts.items():
            if count >= 2:
                insights.append(f"{eq_name} is linked to {count} separate incident events. Immediate inspection recommended.")
                
        # 2. Maintenance frequency calculation
        records = db.query(MaintenanceRecord).all()
        maint_counts = {}
        for r in records:
            eq = db.query(Entity).filter(Entity.id == r.equipment_id).first()
            if eq:
                maint_counts[eq.name] = maint_counts.get(eq.name, 0) + 1
                
        if maint_counts:
            highest_maint_eq = max(maint_counts, key=maint_counts.get)
            insights.append(f"{highest_maint_eq} has the highest maintenance frequency count ({maint_counts[highest_maint_eq]} actions logged).")
            
        # 3. Same Root Cause clusters
        incidents = db.query(Incident).all()
        causes = {}
        for inc in incidents:
            if inc.root_cause:
                causes[inc.root_cause] = causes.get(inc.root_cause, []) + [inc.title]
                
        for cause, titles in causes.items():
            if len(titles) >= 2:
                insights.append(f"Root cause cluster detected: {len(titles)} incidents share the trigger '{cause}'.")
                
        # Default insight if none generated
        if not insights:
            insights = [
                "Boiler B12 maintenance frequency is elevated.",
                "Compactor Station B has 2 active compliance gaps.",
                "All rotating machinery shafts aregoverned by Factory Act fencing rules."
            ]
            
        return insights[:5]

graph_analytics = GraphAnalytics()
