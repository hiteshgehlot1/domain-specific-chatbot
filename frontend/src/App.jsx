import { useState, useRef, useEffect } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function App() {
  const [sessionId, setSessionId] = useState(() => localStorage.getItem("rag_session_id") || "");
  const [pdfFile, setPdfFile] = useState(null);
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("rag_chat_history")) || [];
    } catch {
      return [];
    }
  });
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Advanced settings
  const [provider, setProvider] = useState("groq");
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [chunkCount, setChunkCount] = useState(0);
  const [activeSources, setActiveSources] = useState({});

  const chatEndRef = useRef(null);

  // Sync session and chat history to LocalStorage
  useEffect(() => {
    if (sessionId) {
      localStorage.setItem("rag_session_id", sessionId);
    } else {
      localStorage.removeItem("rag_session_id");
    }
  }, [sessionId]);

  useEffect(() => {
    localStorage.setItem("rag_chat_history", JSON.stringify(chatHistory));
  }, [chatHistory]);

  // Retrieve existing session details on initial mount
  useEffect(() => {
    if (sessionId) {
      fetchSessionInfo(sessionId);
    }
  }, []);

  // Auto-scroll chat window when history updates or loaders toggle
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isLoading]);

  const fetchSessionInfo = async (sid) => {
    try {
      const response = await fetch(`${API_URL}/session/${sid}`);
      if (response.ok) {
        const data = await response.json();
        setUploadedFiles(data.filenames || []);
        setChunkCount(data.chunk_count || 0);
      } else {
        clearAppStateLocal();
      }
    } catch (err) {
      console.error("Failed to fetch session metadata:", err);
    }
  };

  const clearAppStateLocal = () => {
    setSessionId("");
    setChatHistory([]);
    setUploadedFiles([]);
    setChunkCount(0);
    setPdfFile(null);
    setQuestion("");
    setStatus("");
    setError("");
    localStorage.removeItem("rag_session_id");
    localStorage.removeItem("rag_chat_history");
  };

  const uploadPdf = async () => {
    setError("");
    setStatus("");

    if (!pdfFile) {
      setError("Please choose a PDF file to upload.");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", pdfFile);
    if (sessionId) {
      formData.append("session_id", sessionId);
    }

    try {
      const response = await fetch(`${API_URL}/upload-pdf`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Failed to upload PDF.");
      }

      const data = await response.json();
      setSessionId(data.session_id);
      setUploadedFiles(data.filenames || []);
      setChunkCount(data.chunk_count || 0);
      setPdfFile(null);

      const fileInput = document.getElementById("file-input");
      if (fileInput) fileInput.value = "";

      setStatus(`"${pdfFile.name}" processed successfully!`);
      // Hide status toast after 4s
      setTimeout(() => setStatus(""), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const askQuestion = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setStatus("");

    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) return;

    if (!sessionId) {
      setError("Please upload a PDF document in the sidebar first.");
      return;
    }

    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMessage = { role: "user", text: trimmedQuestion, timestamp };
    setChatHistory((prev) => [...prev, userMessage]);
    setQuestion("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          question: trimmedQuestion,
          provider: provider,
          api_key: apiKey.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Failed to generate answer.");
      }

      const data = await response.json();
      const botMessage = {
        role: "assistant",
        text: data.answer,
        sources: data.sources || [],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setChatHistory((prev) => [...prev, botMessage]);
    } catch (err) {
      setError(err.message);
      setChatHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `Error generating response: ${err.message}`,
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetSession = async () => {
    setError("");
    setStatus("");

    if (sessionId) {
      try {
        await fetch(`${API_URL}/reset`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId }),
        });
      } catch (err) {
        console.error("Error clearing session on server:", err);
      }
    }
    clearAppStateLocal();
    setStatus("Session cleared and reset.");
    setTimeout(() => setStatus(""), 4000);
  };

  const toggleSource = (index) => {
    setActiveSources((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const selectSuggestion = (text) => {
    setQuestion(text);
  };

  return (
    <div className="app-container">
      {/* Sidebar Panel */}
      <aside className="sidebar">
        <div className="brand">
          <svg className="logo-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM13 17H11V15H13V17ZM13 13H11V7H13V13Z" fill="currentColor"/>
          </svg>
          <div>
            <h1>DocuQuery</h1>
            <span className="subtitle">Domain-Specific RAG Chatbot</span>
          </div>
        </div>

        {/* Section 1: Upload Documents */}
        <div className="sidebar-section">
          <h2>Upload PDF Documents</h2>
          <div className="upload-box">
            <input
              id="file-input"
              type="file"
              accept="application/pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
            />
            {pdfFile && <p className="selected-filename">Selected: {pdfFile.name}</p>}
            <button
              className="upload-btn primary-btn"
              onClick={uploadPdf}
              disabled={isUploading || !pdfFile}
            >
              {isUploading ? <span className="spinner"></span> : "Process Document"}
            </button>
          </div>
        </div>

        {/* Section 2: Uploaded Documents list */}
        {uploadedFiles.length > 0 && (
          <div className="sidebar-section files-section">
            <h2>Loaded Knowledge ({uploadedFiles.length})</h2>
            <div className="file-list">
              {uploadedFiles.map((filename, i) => (
                <div key={i} className="file-item">
                  <svg className="file-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 2H6C4.9 2 4 2.9 4 4V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V8L14 2ZM16 18H8V16H16V18ZM16 14H8V12H16V14ZM13 9V3.5L18.5 9H13Z" fill="currentColor"/>
                  </svg>
                  <span className="file-name" title={filename}>{filename}</span>
                </div>
              ))}
            </div>
            <div className="metadata">Total Chunks: {chunkCount}</div>
          </div>
        )}

        {/* Section 3: LLM Settings */}
        <div className="sidebar-section settings-section">
          <h2>Model Configuration</h2>
          <div className="form-group">
            <label>AI Provider</label>
            <div className="provider-select">
              <button
                className={`provider-btn ${provider === "groq" ? "active" : ""}`}
                onClick={() => setProvider("groq")}
              >
                Groq
              </button>
              <button
                className={`provider-btn ${provider === "gemini" ? "active" : ""}`}
                onClick={() => setProvider("gemini")}
              >
                Gemini
              </button>
            </div>
          </div>

          <div className="form-group">
            <div className="api-key-header">
              <label>API Key (Optional)</label>
              <span className="toggle-vis" onClick={() => setShowApiKey(!showApiKey)}>
                {showApiKey ? "Hide" : "Show"}
              </span>
            </div>
            <input
              type={showApiKey ? "text" : "password"}
              placeholder={`Enter custom ${provider.toUpperCase()} Key`}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className="field-hint">If blank, server's default environment key is used.</p>
          </div>
        </div>

        {/* Sidebar Actions */}
        <div className="sidebar-footer">
          {sessionId && <div className="session-tag" title={sessionId}>Session ID: {sessionId.substring(0, 8)}...</div>}
          <button className="reset-btn secondary-btn" onClick={resetSession}>
            Reset RAG Session
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="main-content">
        <header className="workspace-header">
          <h2>Conversation</h2>
          {status && <div className="toast success">{status}</div>}
          {error && <div className="toast error">{error}</div>}
        </header>

        {/* Chat History Panel */}
        <div className="chat-window">
          {chatHistory.length === 0 ? (
            <div className="empty-state">
              <div className="empty-graphic">🤖</div>
              <h3>Start your document intelligence query</h3>
              <p>Upload a PDF document on the sidebar. DocuQuery will index and split the contents into a vector store. Then you can ask natural language questions directly about the file contents.</p>
              
              <div className="suggestions-grid">
                <div className="suggestion-card" onClick={() => selectSuggestion("Summarize the key takeaways from the document.")}>
                  <h4>Summarize</h4>
                  <p>Get a quick overview of the key points in the uploaded files.</p>
                </div>
                <div className="suggestion-card" onClick={() => selectSuggestion("What are the main requirements or instructions listed?")}>
                  <h4>Extract Requirements</h4>
                  <p>Identify important action items, instructions, or rules.</p>
                </div>
                <div className="suggestion-card" onClick={() => selectSuggestion("Are there any statistics, percentages, or numbers mentioned?")}>
                  <h4>Analyze Data</h4>
                  <p>Find quantitative statements and figures mentioned.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="chat-history">
              {chatHistory.map((item, index) => (
                <div key={index} className={`chat-message ${item.role} ${item.isError ? "error-message" : ""}`}>
                  <div className="message-header">
                    <span className="sender">{item.role === "user" ? "You" : "DocuQuery AI"}</span>
                    <span className="timestamp">{item.timestamp}</span>
                  </div>
                  <div className="message-content">
                    <p>{item.text}</p>
                  </div>
                  {item.sources && item.sources.length > 0 && (
                    <div className="sources-container">
                      <button className="sources-toggle" onClick={() => toggleSource(index)}>
                        <svg className={`chevron ${activeSources[index] ? "rotated" : ""}`} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M16.59 8.59L12 13.17L7.41 8.59L6 10L12 16L18 10L16.59 8.59Z" fill="currentColor"/>
                        </svg>
                        {activeSources[index] ? "Hide Citations" : `View Citations (${item.sources.length})`}
                      </button>
                      
                      {activeSources[index] && (
                        <div className="sources-list animate-slide-down">
                          {item.sources.map((source, sIdx) => (
                            <div key={sIdx} className="source-item">
                              <span className="source-badge">Source {sIdx + 1}</span>
                              <p className="source-text">{source}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="chat-message assistant loading-message">
                  <div className="message-header">
                    <span className="sender">DocuQuery AI</span>
                  </div>
                  <div className="message-content typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Query Input Panel */}
        <div className="query-panel">
          <form className="query-form" onSubmit={askQuestion}>
            <input
              type="text"
              placeholder={sessionId ? "Ask a question about the uploaded document(s)..." : "Please upload a PDF first..."}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={isLoading || !sessionId}
            />
            <button type="submit" className="primary-btn send-btn" disabled={isLoading || !sessionId || !question.trim()}>
              <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2.01 21L23 12L2.01 3L2 10L17 12L2 14L2.01 21Z" fill="currentColor"/>
              </svg>
            </button>
          </form>
          <div className="query-footer">
            <span>DocuQuery answers strictly based on the uploaded document text. Non-matching queries will return an informative notice.</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
