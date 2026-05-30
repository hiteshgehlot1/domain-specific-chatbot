import os
from uuid import uuid4
from typing import List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.chatbot import answer_question
from backend.embeddings import embed_texts
from backend.pdf_processing import extract_text_from_pdf, split_text
from backend.vector_store import VectorStore

app = FastAPI(title="Domain-Specific RAG Chatbot API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Structure: session_id -> {"vector_store": VectorStore, "filenames": List[str], "chunk_count": int}
session_stores = {}


class UploadResponse(BaseModel):
    session_id: str
    chunk_count: int
    filenames: List[str]
    message: str


class ChatRequest(BaseModel):
    session_id: str
    question: str
    provider: Optional[str] = "groq"
    api_key: Optional[str] = None


class ChatResponse(BaseModel):
    question: str
    answer: str
    sources: List[str]


class ResetRequest(BaseModel):
    session_id: str


@app.post("/upload-pdf", response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...), session_id: Optional[str] = Form(None)):
    """Upload a PDF and build or update the vector store for the session."""
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")

    try:
        extracted_text = extract_text_from_pdf(file.file)
        chunks = split_text(extracted_text)

        if not chunks:
            raise HTTPException(
                status_code=400,
                detail="Could not extract usable text from the PDF. Please try another document.",
            )

        embeddings = embed_texts(chunks)

        # Check if we should append to an existing session
        if session_id and session_id in session_stores:
            session_data = session_stores[session_id]
            vector_store = session_data["vector_store"]
            vector_store.add_embeddings(embeddings, chunks)
            session_data["filenames"].append(file.filename)
            session_data["chunk_count"] += len(chunks)
        else:
            vector_store = VectorStore(embeddings.shape[1])
            vector_store.add_embeddings(embeddings, chunks)
            session_id = session_id or str(uuid4())
            session_stores[session_id] = {
                "vector_store": vector_store,
                "filenames": [file.filename],
                "chunk_count": len(chunks)
            }

        return UploadResponse(
            session_id=session_id,
            chunk_count=session_stores[session_id]["chunk_count"],
            filenames=session_stores[session_id]["filenames"],
            message="PDF uploaded and processed successfully.",
        )

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process PDF. {str(error)}",
        )


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    """Answer a user question using only the uploaded PDF content."""
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    session_data = session_stores.get(request.session_id)
    if session_data is None:
        raise HTTPException(status_code=404, detail="Session not found. Upload a PDF first.")

    vector_store = session_data["vector_store"]
    try:
        answer, sources = answer_question(
            request.question,
            vector_store,
            provider=request.provider,
            api_key=request.api_key
        )
        return ChatResponse(question=request.question, answer=answer, sources=sources)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/session/{session_id}")
def get_session_info(session_id: str):
    """Retrieve metadata about the session (loaded files, total chunks)."""
    session_data = session_stores.get(session_id)
    if session_data is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {
        "session_id": session_id,
        "filenames": session_data["filenames"],
        "chunk_count": session_data["chunk_count"]
    }


@app.post("/reset")
def reset(request: ResetRequest):
    """Reset the chat session and clear stored vectors."""
    session_data = session_stores.pop(request.session_id, None)
    if session_data is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"detail": "Session cleared."}


@app.get("/health")
def health():
    return {"status": "ok"}
