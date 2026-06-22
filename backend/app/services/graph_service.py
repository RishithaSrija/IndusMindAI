import logging
import networkx as nx
from sqlalchemy.orm import Session
from ..database.models import KnowledgeGraphNode, KnowledgeGraphEdge, Entity

logger = logging.getLogger("indusmind.graph_service")

class GraphService:
    def get_react_flow_data(self, db: Session) -> dict:
        """Fetch all graph nodes and edges, compute positioning with NetworkX, and return React Flow JSON."""
        nodes = db.query(KnowledgeGraphNode).all()
        edges = db.query(KnowledgeGraphEdge).all()

        if not nodes:
            return {"nodes": [], "edges": []}

        # Build NetworkX graph to calculate layout positions
        G = nx.Graph()
        node_map = {}
        for node in nodes:
            # Map graph node ID to properties
            entity = db.query(Entity).filter(Entity.id == node.entity_id).first()
            entity_type = entity.type if entity else "Unknown"
            
            node_map[node.id] = {
                "id": str(node.id),
                "label": node.label,
                "type": entity_type,
                "properties": node.properties_json or {}
            }
            G.add_node(node.id)

        for edge in edges:
            G.add_edge(edge.source_id, edge.target_id)

        # Calculate spring layout coordinates (x, y)
        # We scale the coordinates to make the spacing comfortable (e.g. 800px spread)
        try:
            pos = nx.spring_layout(G, k=1.5, iterations=50)
            # Map coordinates to scale
            positions = {nid: {"x": float(coord[0]) * 500 + 400, "y": float(coord[1]) * 500 + 400} for nid, coord in pos.items()}
        except Exception as e:
            logger.warning(f"Failed to calculate network layout positions: {e}. Using circular layout.")
            try:
                pos = nx.circular_layout(G)
                positions = {nid: {"x": float(coord[0]) * 350 + 400, "y": float(coord[1]) * 350 + 400} for nid, coord in pos.items()}
            except Exception:
                # Basic absolute grid positioning as final fallback
                positions = {node.id: {"x": (i % 5) * 200 + 50, "y": (i // 5) * 150 + 50} for i, node in enumerate(nodes)}

        # Format React Flow nodes
        react_nodes = []
        for node in nodes:
            nid = node.id
            n_data = node_map.get(nid, {"id": str(nid), "label": node.label, "type": "Unknown", "properties": {}})
            pos = positions.get(nid, {"x": 100, "y": 100})
            
            react_nodes.append({
                "id": str(nid),
                "type": "customNode",  # Frontend custom render
                "position": pos,
                "data": {
                    "label": n_data["label"],
                    "type": n_data["type"],
                    "properties": n_data["properties"]
                }
            })

        # Format React Flow edges
        react_edges = []
        for edge in edges:
            react_edges.append({
                "id": f"e-{edge.source_id}-{edge.target_id}-{edge.id}",
                "source": str(edge.source_id),
                "target": str(edge.target_id),
                "type": "smoothstep",
                "label": edge.relation_type,
                "animated": True,
                "style": {"stroke": "#a855f7"},  # Sleek purple lines
                "data": edge.properties_json or {}
            })

        return {"nodes": react_nodes, "edges": react_edges}

graph_service = GraphService()
