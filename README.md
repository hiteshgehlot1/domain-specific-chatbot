# Domain-Specific RAG Chatbot

A beginner-friendly Python chatbot that uses uploaded PDF documents as the only source of truth. The system extracts PDF text, creates vector embeddings, stores them in FAISS, and answers user questions through Groq API.

<img width="1920" height="1080" alt="screenshot-1780136907196" src="https://github.com/user-attachments/assets/9ed6202a-3560-418c-b355-79b011de67c7" />


## Features

- Upload PDF documents
- Extract text using PyMuPDF
- Split text into overlapping chunks
- Generate embeddings with `sentence-transformers` `all-MiniLM-L6-v2`
- Store embeddings in FAISS
- Retrieve relevant text chunks using semantic similarity
- Generate answers with Groq API `mixtral-8x7b-32768`
- Minimal React frontend with FastAPI backend and upload/chat UI

## Setup

1. Create and activate a Python virtual environment.

```bash
python -m venv venv
venv\Scripts\activate
```

2. Install backend dependencies.

```bash
pip install -r requirements.txt
```

3. Set your Groq API key.

On Windows PowerShell:

```powershell
$env:GROQ_API_KEY = "YOUR_GROQ_API_KEY"
```

On macOS / Linux:

```bash
export GROQ_API_KEY="YOUR_GROQ_API_KEY"
```

Get a free Groq API key at https://console.groq.com

4. Install frontend dependencies.

```bash
cd frontend
npm install
```

5. Run the backend server.

```bash
uvicorn backend.main:app --reload
```

6. Run the frontend app.

```bash
cd frontend
npm run dev
```

7. Open the URL shown by Vite in your browser.

## Optional API URL

If your backend is not on `http://localhost:8000`, create `frontend/.env` with:

```bash
VITE_API_URL=http://localhost:8000
```

## Usage

- Upload a PDF file in the sidebar.
- Enter a question in the chat box.
- The bot will answer using only the uploaded documents.
- If the information is not available, it responds:
  `The uploaded documents do not contain enough information.`

## Notes

- Keep the `GROQ_API_KEY` environment variable available before starting the app.
- The chatbot is intentionally domain-specific and does not use external knowledge beyond uploaded files.

## Troubleshooting

- If the PDF is invalid, the app will show an error message.
- If the query is empty, you will be asked to enter a question.
- If Groq API calls fail, verify the API key and network connection.
