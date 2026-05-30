import fitz


def extract_text_from_pdf(file_stream):
    """Extract text from an uploaded PDF file stream or raw bytes."""
    try:
        if isinstance(file_stream, (bytes, bytearray)):
            file_bytes = bytes(file_stream)
        else:
            file_bytes = file_stream.read()

        if not file_bytes:
            raise ValueError("Uploaded PDF is empty.")

        doc = fitz.open(stream=file_bytes, filetype="pdf")
        text_pages = []

        for page in doc:
            page_text = page.get_text()
            if page_text:
                text_pages.append(page_text)

        doc.close()
        full_text = "\n".join(text_pages).strip()

        if not full_text:
            raise ValueError("No text could be extracted from this PDF.")

        return full_text

    except RuntimeError as error:
        raise ValueError("The uploaded file is not a valid PDF.") from error
    except Exception as error:
        raise ValueError("Failed to extract text from PDF.") from error


def split_text(text, chunk_size=400, overlap=100):
    """Split text into overlapping chunks for retrieval."""
    words = text.split()
    if not words:
        return []

    chunks = []
    start = 0

    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk = " ".join(words[start:end]).strip()
        if chunk:
            chunks.append(chunk)

        if end == len(words):
            break

        start += chunk_size - overlap

    return chunks
