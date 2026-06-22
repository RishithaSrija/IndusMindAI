import logging
from sqlalchemy.orm import Session
from ..database.models import Document, Entity, Incident, MaintenanceRecord
from ..services.rag_service import rag_service
from ..services.graph_analytics import graph_analytics

logger = logging.getLogger("indusmind.industrial_search")

class IndustrialSearch:
    def keyword_search(self, db: Session, query: str, filters: dict = None) -> list:
        """Search text fields in SQL tables directly using pattern matching."""
        results = []
        q = f"%{query}%"
        
        # 1. Search Documents
        docs_q = db.query(Document).filter(Document.raw_text.ilike(q))
        if filters and filters.get("doc_type"):
            docs_q = docs_q.filter(Document.file_type == filters["doc_type"])
        docs = docs_q.limit(10).all()
        for d in docs:
            results.append({
                "id": f"doc-{d.id}",
                "title": d.filename,
                "type": "Document",
                "relevance_score": 90.0,
                "snippet": d.summary or (d.raw_text[:200] + "..." if d.raw_text else "No text content"),
                "metadata": {"file_type": d.file_type, "upload_date": d.upload_date.isoformat()}
            })
            
        # 2. Search Entities
        ent_q = db.query(Entity).filter(Entity.name.ilike(q))
        if filters and filters.get("entity_type"):
            ent_q = ent_q.filter(Entity.type == filters["entity_type"])
        entities = ent_q.limit(10).all()
        for e in entities:
            results.append({
                "id": f"entity-{e.id}",
                "title": e.name,
                "type": e.type,
                "relevance_score": 85.0,
                "snippet": f"Entity tag: {e.name}. Attributes: {e.metadata_json or {}}",
                "metadata": e.metadata_json or {}
            })
            
        # 3. Search Incidents
        inc_q = db.query(Incident).filter(Incident.title.ilike(q) | Incident.description.ilike(q))
        if filters and filters.get("severity"):
            inc_q = inc_q.filter(Incident.severity == filters["severity"])
        incidents = inc_q.limit(10).all()
        for i in incidents:
            results.append({
                "id": f"incident-{i.id}",
                "title": i.title,
                "type": "Incident",
                "relevance_score": 88.0,
                "snippet": i.description,
                "metadata": {"severity": i.severity, "status": i.status, "root_cause": i.root_cause}
            })
            
        # 4. Search Maintenance Records
        maint_q = db.query(MaintenanceRecord).filter(MaintenanceRecord.findings.ilike(q) | MaintenanceRecord.actions_taken.ilike(q))
        records = maint_q.limit(10).all()
        for r in records:
            eq = db.query(Entity).filter(Entity.id == r.equipment_id).first()
            eq_name = eq.name if eq else f"Asset #{r.equipment_id}"
            results.append({
                "id": f"maint-{r.id}",
                "title": f"Maintenance Log: {eq_name}",
                "type": "Maintenance",
                "relevance_score": 80.0,
                "snippet": f"Findings: {r.findings} | Actions: {r.actions_taken}",
                "metadata": {"cost": r.cost, "type": r.maintenance_type, "date": r.date.isoformat()}
            })
            
        return results

    def semantic_search(self, db: Session, query: str, filters: dict = None) -> list:
        """Search vectorstore using FAISS semantic embeddings similarity."""
        results = []
        search_results = rag_service.search(query, top_k=8)
        
        for res in search_results:
            doc_id = res["document_id"]
            # Apply filters if document parameters checked
            doc = db.query(Document).filter(Document.id == doc_id).first()
            if not doc:
                continue
                
            if filters and filters.get("doc_type") and doc.file_type != filters["doc_type"]:
                continue
                
            results.append({
                "id": f"sem-{doc_id}-{res['page_number']}",
                "title": f"{doc.filename} (Page {res['page_number']})",
                "type": "Document",
                "relevance_score": round(res["relevance_score"] * 100.0, 1),
                "snippet": res["snippet"],
                "metadata": {"character_count": len(res["snippet"]), "filename": doc.filename}
            })
            
        return results

    def graph_search(self, db: Session, query: str, filters: dict = None) -> list:
        """Run structural graph traversal matches returning connected entities."""
        results = []
        g_data = graph_analytics.run_graph_query(db, query)
        
        res_type = g_data.get("result_type", "")
        items = g_data.get("data", [])
        
        # Format the nodes returned by graph traverser
        for idx, item in enumerate(items):
            # Fetch matched entities details if possible
            ent = db.query(Entity).filter(Entity.name == item).first()
            if ent:
                results.append({
                    "id": f"graph-{ent.id}",
                    "title": ent.name,
                    "type": ent.type,
                    "relevance_score": 95.0,
                    "snippet": f"Structural graph match under routing query context. Type: {ent.type}.",
                    "metadata": ent.metadata_json or {}
                })
            else:
                results.append({
                    "id": f"graph-mock-{idx}",
                    "title": item,
                    "type": "Graph Node",
                    "relevance_score": 85.0,
                    "snippet": f"Linked entity matching structural traversal check: '{item}'",
                    "metadata": {"query_type": res_type}
                })
        return results

    def hybrid_search(self, db: Session, query: str, filters: dict = None, mode: str = "hybrid") -> list:
        """Execute and merge searches using the selected search engine mode."""
        if not query.strip():
            return []
            
        logger.info(f"Industrial Search triggered. Query: '{query}', Mode: '{mode}', Filters: {filters}")
        
        if mode == "keyword":
            return self.keyword_search(db, query, filters)
        elif mode == "semantic":
            return self.semantic_search(db, query, filters)
        elif mode == "graph":
            return self.graph_search(db, query, filters)
            
        # Hybrid Fusion Mode: execute all, rank, deduplicate
        k_res = self.keyword_search(db, query, filters)
        s_res = self.semantic_search(db, query, filters)
        g_res = self.graph_search(db, query, filters)
        
        seen = set()
        merged = []
        
        # Prioritize graph connections, then semantic RAG, then exact text
        for item in g_res + s_res + k_res:
            title_key = item["title"].lower()
            if title_key not in seen:
                seen.add(title_key)
                merged.append(item)
                
        # Sort merged list by relevance score descending
        merged.sort(key=lambda x: x["relevance_score"], reverse=True)
        return merged[:15]

industrial_search = IndustrialSearch()
