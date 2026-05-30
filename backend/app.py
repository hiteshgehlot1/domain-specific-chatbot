import streamlit as st

from chatbot import answer_question
from embeddings import embed_texts
from pdf_processing import extract_text_from_pdf, split_text
from vector_store import VectorStore


st.set_page_config(page_title="Domain-Specific RAG Chatbot", page_icon="🤖")
st.title("Domain-Specific RAG Chatbot")
st.write("Upload a PDF document and ask questions that can only be answered from the uploaded content.")


def init_session_state():
    """Initialize Streamlit session state for chat history and vector store."""
    if "history" not in st.session_state:
        st.session_state.history = []
    if "vector_store" not in st.session_state:
        st.session_state.vector_store = None
    if "loaded_chunks" not in st.session_state:
        st.session_state.loaded_chunks = []


def reset_app_state():
    """Clear all conversation and upload state."""
    st.session_state.history = []
    st.session_state.vector_store = None
    st.session_state.loaded_chunks = []


init_session_state()

with st.sidebar:
    st.header("Instructions")
    st.markdown(
        "- Upload a PDF document.\n"
        "- Ask a question about the uploaded content.\n"
        "- The bot answers only from the uploaded documents.\n"
        "- If the answer is not in the documents, it will say so."
    )
    st.markdown("---")
    st.markdown("**Environment variable needed:** `GEMINI_API_KEY`")

if st.button("Clear history and uploaded data"):
    reset_app_state()
    st.success("Chat history and uploaded data have been cleared.")

uploaded_file = st.file_uploader("Upload PDF document", type=["pdf"])

if uploaded_file is not None:
    try:
        extracted_text = extract_text_from_pdf(uploaded_file)
        chunks = split_text(extracted_text)

        if not chunks:
            st.error("Could not split the PDF text into chunks. Please try a different file.")
        else:
            embeddings = embed_texts(chunks)
            store = VectorStore(embeddings.shape[1])
            store.add_embeddings(embeddings, chunks)

            st.session_state.vector_store = store
            st.session_state.loaded_chunks = chunks
            st.success(f"PDF loaded successfully with {len(chunks)} text chunks.")

    except ValueError as error:
        st.error(f"PDF error: {error}")
    except Exception as error:
        st.error(f"Unexpected error during upload: {error}")

question = st.text_input("Ask a question about the uploaded PDF")

if st.button("Send"):
    if not question.strip():
        st.warning("Please enter a question before sending.")
    elif st.session_state.vector_store is None:
        st.warning("Please upload a PDF document first.")
    else:
        try:
            answer, sources = answer_question(question, st.session_state.vector_store)
            st.session_state.history.append(("user", question))
            st.session_state.history.append(("assistant", answer))
        except Exception as error:
            st.error(f"Error generating an answer: {error}")

if st.session_state.history:
    st.markdown("### Chat History")
    for role, message in st.session_state.history:
        if role == "user":
            st.chat_message("user").write(message)
        else:
            st.chat_message("assistant").write(message)
