import logging
import json
from sqlalchemy.orm import Session
from ..database.models import Entity, Relationship, KnowledgeGraphNode, KnowledgeGraphEdge

logger = logging.getLogger("indusmind.entity_service")

class EntityService:
    def get_or_create_entity(self, db: Session, name: str, entity_type: str, metadata: dict = None) -> Entity:
        """Fetch an entity if it exists, otherwise create it along with its KnowledgeGraphNode."""
        name = name.strip()
        entity_type = entity_type.strip()
        
        # Check database
        entity = db.query(Entity).filter(Entity.name == name, Entity.type == entity_type).first()
        
        if not entity:
            entity = Entity(name=name, type=entity_type, metadata_json=metadata or {})
            db.add(entity)
            db.commit()
            db.refresh(entity)
            
            # Auto-create graph node representation
            self.create_graph_node(db, entity)
        else:
            # Update metadata if new keys present
            if metadata:
                updated_meta = {**(entity.metadata_json or {}), **metadata}
                entity.metadata_json = updated_meta
                db.commit()
                db.refresh(entity)
                
                # Sync graph node properties
                node = db.query(KnowledgeGraphNode).filter(KnowledgeGraphNode.entity_id == entity.id).first()
                if node:
                    node.properties_json = updated_meta
                    db.commit()
                    
        return entity

    def create_graph_node(self, db: Session, entity: Entity) -> KnowledgeGraphNode:
        """Create a knowledge graph node representing an entity."""
        node = db.query(KnowledgeGraphNode).filter(KnowledgeGraphNode.entity_id == entity.id).first()
        if not node:
            node = KnowledgeGraphNode(
                entity_id=entity.id,
                label=entity.name,
                properties_json=entity.metadata_json or {}
            )
            db.add(node)
            db.commit()
            db.refresh(node)
        return node

    def add_relationship(self, db: Session, source_entity: Entity, target_entity: Entity, rel_type: str, description: str = "") -> Relationship:
        """Record a relationship between two entities and insert it as an edge in the graph."""
        # Find if relationship already exists
        rel = db.query(Relationship).filter(
            Relationship.source_id == source_entity.id,
            Relationship.target_id == target_entity.id,
            Relationship.type == rel_type
        ).first()

        if not rel:
            rel = Relationship(
                source_id=source_entity.id,
                target_id=target_entity.id,
                type=rel_type,
                weight=1.0,
                description=description
            )
            db.add(rel)
            db.commit()
            db.refresh(rel)
            
            # Sync to knowledge graph edge
            self.create_graph_edge(db, source_entity, target_entity, rel_type, description)
        return rel

    def create_graph_edge(self, db: Session, source_entity: Entity, target_entity: Entity, rel_type: str, description: str = ""):
        """Link graph nodes by establishing a graph edge between them."""
        # Fetch graph nodes
        src_node = db.query(KnowledgeGraphNode).filter(KnowledgeGraphNode.entity_id == source_entity.id).first()
        tgt_node = db.query(KnowledgeGraphNode).filter(KnowledgeGraphNode.entity_id == target_entity.id).first()
        
        if not src_node:
            src_node = self.create_graph_node(db, source_entity)
        if not tgt_node:
            tgt_node = self.create_graph_node(db, target_entity)

        # Check existing edge
        edge = db.query(KnowledgeGraphEdge).filter(
            KnowledgeGraphEdge.source_id == src_node.id,
            KnowledgeGraphEdge.target_id == tgt_node.id,
            KnowledgeGraphEdge.relation_type == rel_type
        ).first()

        if not edge:
            edge = KnowledgeGraphEdge(
                source_id=src_node.id,
                target_id=tgt_node.id,
                relation_type=rel_type,
                properties_json={"description": description}
            )
            db.add(edge)
            db.commit()

entity_service = EntityService()
