import os
import logging
import numpy as np
import google.generativeai as genai

logger = logging.getLogger("indusmind.embedding")

class EmbeddingService:
    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY", "")
        if self.api_key:
            try:
                genai.configure(api_key=self.api_key)
                self.model = "models/text-embedding-004"
                logger.info("Gemini Embedding service configured successfully.")
            except Exception as e:
                logger.error(f"Failed to configure Gemini Embeddings: {e}")
                self.model = None
        else:
            logger.warning("GEMINI_API_KEY not found in environment. Using offline embedding fallback.")
            self.model = None

    def get_embedding(self, text: str) -> list:
        if not text:
            return [0.0] * 768

        if self.model and self.api_key:
            try:
                # Use Gemini text embedding
                result = genai.embed_content(
                    model=self.model,
                    contents=text,
                    task_type="retrieval_document"
                )
                return result['embedding']
            except Exception as e:
                logger.error(f"Error calling Gemini Embedding API: {e}. Falling back to offline embedding.")
        
        # Deterministic offline mock vector of dimension 768
        # We seed the generator using characters hash of text to ensure the same query gets the same vector
        char_sum = sum(ord(c) for c in text)
        np.random.seed(char_sum % 2**32)
        vec = np.random.normal(0, 1, 768)
        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    def get_embeddings(self, texts: list) -> list:
        return [self.get_embedding(t) for t in texts]

embedding_service = EmbeddingService()
