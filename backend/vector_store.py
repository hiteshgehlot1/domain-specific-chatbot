import faiss
import numpy as np


class VectorStore:
    """A simple FAISS-backed vector store for text chunk retrieval."""

    def __init__(self, dimension):
        self.dimension = dimension
        self.index = faiss.IndexFlatIP(dimension)
        self.texts = []

    def add_embeddings(self, embeddings, texts):
        """Add embeddings and associated text chunks to the store."""
        embeddings = np.array(embeddings, dtype="float32")
        if embeddings.ndim == 1:
            embeddings = np.expand_dims(embeddings, axis=0)

        faiss.normalize_L2(embeddings)
        self.index.add(embeddings)
        self.texts.extend(texts)

    def search(self, query_embedding, top_k=5):
        """Return the top-k text chunks most similar to the query embedding."""
        query_vector = np.array(query_embedding, dtype="float32").reshape(1, -1)
        faiss.normalize_L2(query_vector)

        if self.index.ntotal == 0:
            return []

        _, indices = self.index.search(query_vector, top_k)
        results = []

        for idx in indices[0]:
            if idx != -1 and idx < len(self.texts):
                results.append(self.texts[idx])

        return results
