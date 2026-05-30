import os
import requests
from typing import List, Tuple
from groq import Groq

from backend.embeddings import embed_query


def build_prompt(question: str, contexts: List[str]) -> str:
    """Construct a prompt that forces the model to answer from the uploaded documents only."""
    context_text = "\n\n---\n\n".join(contexts)
    return (
        "You are a domain-specific assistant. Answer using ONLY the information provided in the uploaded documents. "
        "If the answer is not contained in the context, reply exactly: The uploaded documents do not contain enough information.\n\n"
        "Context:\n" + context_text + "\n\n"
        "Question: " + question + "\n\nAnswer:"
    )


def generate_answer(question: str, contexts: List[str], provider: str = "groq", api_key: str = None) -> str:
    """Query Groq API or Gemini API and return the model response."""
    if not question.strip():
        raise ValueError("Question cannot be empty.")

    if not contexts:
        return "The uploaded documents do not contain enough information."

    prompt = build_prompt(question, contexts)

    if provider == "gemini":
        key = api_key or os.getenv("GEMINI_API_KEY")
        if not key:
            raise EnvironmentError("GEMINI_API_KEY environment variable is required. Please set it or provide it in settings.")

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={key}"
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }],
            "generationConfig": {
                "temperature": 0.0,
                "maxOutputTokens": 1024
            }
        }
        try:
            response = requests.post(url, json=payload, timeout=30)
            response.raise_for_status()
            data = response.json()
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    answer = parts[0].get("text", "").strip()
                    return answer or "The uploaded documents do not contain enough information."
            return "The uploaded documents do not contain enough information."
        except Exception as error:
            raise RuntimeError(f"Gemini API request failed. Please check your API key and network connection. Details: {str(error)}") from error

    else:
        # Default to Groq
        key = api_key or os.getenv("GROQ_API_KEY")
        if not key:
            raise EnvironmentError("GROQ_API_KEY environment variable is required. Please set it or provide it in settings.")

        client = Groq(api_key=key)
        try:
            response = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {"role": "system", "content": "You are a helpful assistant that answers questions based on provided documents."},
                    {"role": "user", "content": prompt}
                ],
                temperature=0.0,
                max_tokens=1024,
            )
            answer = response.choices[0].message.content.strip() if response.choices else ""
            return answer or "The uploaded documents do not contain enough information."
        except Exception as error:
            raise RuntimeError(f"Groq API request failed. Please check your API key and network connection. Details: {str(error)}") from error


def answer_question(question: str, vector_store, provider: str = "groq", api_key: str = None) -> Tuple[str, List[str]]:
    """Retrieve relevant chunks and generate an answer from the selected provider."""
    query_embedding = embed_query(question)
    top_chunks = vector_store.search(query_embedding, top_k=4)
    answer = generate_answer(question, top_chunks, provider=provider, api_key=api_key)
    return answer, top_chunks
