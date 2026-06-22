import json
import logging
from sqlalchemy.orm import Session
from ..services.llm_service import llm_service
from ..services.rag_service import rag_service
from ..schemas.schemas import ChatResponse, Citation

logger = logging.getLogger("indusmind.copilot_agent")

class CopilotAgent:
    def answer_query(self, db: Session, user_id: int, query: str, chat_history_list: list = None) -> ChatResponse:
        """Query FAISS index for snippets, merge history, and ask Gemini for answers with citations."""
        logger.info(f"Copilot Agent processing query: '{query}'")
        
        # 1. Search vectorstore for matching chunks
        search_results = rag_service.search(query, top_k=5)
        
        context_str = ""
        citations = []
        related_docs = []
        for res in search_results:
            context_str += f"[Source: {res['filename']} (Page: {res['page_number']})] {res['snippet']}\n\n"
            citations.append(Citation(
                document_name=res["filename"],
                page_number=res["page_number"],
                relevant_chunk=res["snippet"],
                confidence_pct=res["relevance_score"] * 100.0
            ))
            if res["filename"] not in related_docs:
                related_docs.append(res["filename"])

        # 2. Compile recent chat history
        history_str = ""
        if chat_history_list:
            # chat_history_list expected as list of dicts: [{"user": "...", "assistant": "..."}]
            for msg in chat_history_list[-4:]: # Last 4 turns
                history_str += f"User: {msg.get('user')}\nAssistant: {msg.get('assistant')}\n"

        # 3. Construct Gemini Prompt
        prompt = f"""
        You are an expert industrial knowledge assistant. Use the provided documentation context to answer the user query.
        
        Chat History:
        {history_str}

        Relevant Documentation Context:
        {context_str if context_str else "No direct documentation matches found in the knowledge base."}

        User Query:
        {query}

        Provide your output in valid JSON matching this schema:
        {{
            "answer": "string (your comprehensive answer, including citations of filenames where relevant)",
            "confidence_score": float (from 0.0 to 100.0, indicating how well the provided context supports the answer)
        }}

        Do NOT include any markdown code blocks (like ```json) in your response, just return the raw JSON string.
        """
        
        system_instruction = "You are an operations brain assistant for industrial assets, safety acts, SOPs, and manuals. You are precise, conservative about safety, and never make up facts. Cite your sources."
        
        response_str = llm_service.query(prompt, system_instruction=system_instruction, json_mode=True)
        
        try:
            res_json = json.loads(response_str)
        except Exception as e:
            logger.error(f"Failed to parse copilot response JSON: {e}. Output was: {response_str}")
            res_json = {
                "answer": "I parsed the document libraries but was unable to compile a structured response. Please ensure your query relates to active machinery logs, Factory Act sections, or ISO guidelines.",
                "confidence_score": 30.0
            }

        # Override confidence score to 0 if no sources were found to keep RAG honest
        final_confidence = res_json.get("confidence_score", 50.0)
        if not search_results:
            final_confidence = min(final_confidence, 25.0)

        return ChatResponse(
            answer=res_json.get("answer", ""),
            confidence_score=final_confidence,
            sources=citations,
            related_documents=related_docs
        )

copilot_agent = CopilotAgent()
