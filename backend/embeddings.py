import numpy as np
from sentence_transformers import SentenceTransformer

_model = None


def load_embedding_model():
    """Load the sentence-transformers embedding model once."""
    global _model
    if _model is None:
        _model = SentenceTransformer("all-MiniLM-L6-v2")
    return _model


def embed_texts(texts):
    """Convert a list of text chunks into vector embeddings."""
    model = load_embedding_model()
    embeddings = model.encode(texts, convert_to_numpy=True, show_progress_bar=False)
    if embeddings.ndim == 1:
        embeddings = np.expand_dims(embeddings, axis=0)
    return embeddings.astype("float32")


def embed_query(query):
    """Convert a user query into a vector embedding."""
    model = load_embedding_model()
    embedding = model.encode([query], convert_to_numpy=True, show_progress_bar=False)
    return embedding.astype("float32")[0]
