import os
import pickle
import logging
import faiss
import numpy as np
from .embedding_service import embedding_service

logger = logging.getLogger("indusmind.rag")

class RAGService:
    def __init__(self, directory="./vectorstore"):
        self.directory = directory
        self.index_file = os.path.join(directory, "faiss.index")
        self.meta_file = os.path.join(directory, "metadata.pkl")
        self.dimension = 768
        
        # Ensure directories exist
        os.makedirs(self.directory, exist_ok=True)
        
        self.index = None
        self.metadata = []
        self.load_index()

    def load_index(self):
        """Load the FAISS index and metadata from disk if they exist, else initialize new."""
        try:
            if os.path.exists(self.index_file) and os.path.exists(self.meta_file):
                self.index = faiss.read_index(self.index_file)
                with open(self.meta_file, "rb") as f:
                    self.metadata = pickle.load(f)
                logger.info(f"Loaded FAISS index containing {self.index.ntotal} vectors.")
            else:
                self.init_index()
        except Exception as e:
            logger.error(f"Failed to load FAISS index: {e}. Initializing a new index.")
            self.init_index()

    def init_index(self):
        """Initialize a new IndexFlatIP (Inner Product/Cosine similarity when normalized) index."""
        # IndexFlatIP is great for normalized vectors (cosine similarity)
        self.index = faiss.IndexFlatIP(self.dimension)
        self.metadata = []
        self.save_index()
        logger.info("Initialized a new FAISS index.")

    def save_index(self):
        """Save the current FAISS index and metadata to disk."""
        try:
            if self.index:
                faiss.write_index(self.index, self.index_file)
            with open(self.meta_file, "wb") as f:
                pickle.dump(self.metadata, f)
            logger.info("Saved FAISS index and metadata successfully.")
        except Exception as e:
            logger.error(f"Error saving FAISS index: {e}")

    def add_chunks(self, document_id: int, filename: str, chunks: list):
        """Embed list of text chunks and index them into FAISS along with page numbers."""
        import re
        if not chunks:
            return
        
        logger.info(f"Indexing {len(chunks)} chunks for document {filename} (ID: {document_id})")
        embeddings = []
        for chunk in chunks:
            emb = embedding_service.get_embedding(chunk)
            embeddings.append(emb)

        # Convert to float32 numpy array
        vectors = np.array(embeddings).astype('float32')
        
        # Normalize vectors for Cosine Similarity (IndexFlatIP)
        faiss.normalize_L2(vectors)
        
        # Add to index
        self.index.add(vectors)
        
        # Record metadata with page parsing
        for chunk in chunks:
            # Parse page number using regex tag
            page_match = re.search(r'---\s*Page\s*(\d+)\s*---', chunk, re.IGNORECASE)
            page_num = int(page_match.group(1)) if page_match else 1
            
            self.metadata.append({
                "document_id": document_id,
                "filename": filename,
                "text": chunk,
                "page_number": page_num
            })
            
        self.save_index()

    def search(self, query: str, top_k: int = 5) -> list:
        """Search the FAISS index. Returns a list of dictionaries with source details."""
        if not self.index or self.index.ntotal == 0:
            return []

        # Get query embedding
        query_vec = np.array([embedding_service.get_embedding(query)]).astype('float32')
        faiss.normalize_L2(query_vec)

        # Search index
        scores, indices = self.index.search(query_vec, min(top_k, self.index.ntotal))
        
        results = []
        for i, idx in enumerate(indices[0]):
            if idx == -1 or idx >= len(self.metadata):
                continue
            
            meta = self.metadata[idx]
            # Convert raw FAISS inner-product score to confidence percentage
            score = float(scores[0][i])
            # Map score [-1, 1] to [0, 1]
            confidence = max(0.0, min(1.0, (score + 1.0) / 2.0))
            
            results.append({
                "document_id": meta["document_id"],
                "filename": meta["filename"],
                "snippet": meta["text"],
                "page_number": meta.get("page_number", 1),
                "relevance_score": confidence
            })
            
        return results


rag_service = RAGService()
