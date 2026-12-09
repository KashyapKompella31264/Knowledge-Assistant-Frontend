import { useEffect, useRef, useState } from 'react'
import { API_BASE, askQuestion } from './api'
import Markdown from './Markdown'
import './App.css'

const TOPICS = [
  { name: 'Distributed systems', tag: '01', question: 'What is the CAP theorem?', description: 'Consistency, availability & the tradeoffs between them.' },
  { name: 'Data & storage', tag: '02', question: 'Explain ACID properties', description: 'Transactions, sharding & keeping data reliable.' },
  { name: 'Scale & performance', tag: '03', question: 'What is load balancing?', description: 'Traffic, caching & designing for growth.' },
  { name: 'Resilient architecture', tag: '04', question: 'What is the circuit breaker pattern?', description: 'Failures, recovery & services that hold up.' },
]

function Icon({ name, size = 20 }) {
  const paths = {
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    book: <><path d="M12 5v15M3 4h5a4 4 0 0 1 4 2 4 4 0 0 1 4-2h5v15h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3z" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    copy: <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V3H3v13h5" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1" /></>,
    moon: <path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z" />,
    file: <><path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function initialTheme() {
  try { return localStorage.getItem('ka-theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme)
  const [question, setQuestion] = useState('')
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [showEvidence, setShowEvidence] = useState(false)
  const [copied, setCopied] = useState(null)
  const [documents, setDocuments] = useState([])
  const [showLibrary, setShowLibrary] = useState(false)
  const howItWorksRef = useRef(null)
  const inputRef = useRef(null)
  const formRef = useRef(null)
  const bottomRef = useRef(null)
  const pendingRef = useRef(false)
  const controllerRef = useRef(null)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('ka-theme', theme) } catch { /* Storage is optional. */ }
  }, [theme])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    fetch(`${API_BASE}/library`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => setDocuments(Array.isArray(data.documents) ? data.documents : []))
      .catch(() => {})
    return () => { clearTimeout(timeout); controller.abort() }
  }, [])

  useEffect(() => {
    const onKeyDown = event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault()
        formRef.current?.requestSubmit()
      }
      if (event.key === '/' && document.activeElement === document.body) {
        event.preventDefault()
        inputRef.current?.focus()
      }
      if (event.key === 'Escape' && document.activeElement === inputRef.current) setQuestion('')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (entries.length || loading) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [entries, loading])

  useEffect(() => () => {
    controllerRef.current?.abort()
    clearTimeout(copyTimerRef.current)
  }, [])

  async function submit(text, retryId = null) {
    const value = text.trim()
    if (!value || value.length > 1000 || pendingRef.current) return
    pendingRef.current = true
    const id = retryId || crypto.randomUUID()
    setLoading(true)
    setPendingId(id)
    setError(null)
    setQuestion('')
    setShowLibrary(false)
    setShowEvidence(false)
    if (!retryId) setEntries(previous => [...previous, { id, question: value }])
    const controller = new AbortController()
    controllerRef.current = controller
    const timer = setTimeout(() => controller.abort(), 60000)
    try {
      const result = await askQuestion(value, { signal: controller.signal })
      setEntries(previous => previous.map(entry => entry.id === id ? { ...entry, ...result } : entry))
      setSelected(id)
    } catch (failure) {
      setError({ message: failure.message, question: value, id })
      setQuestion(value)
    } finally {
      clearTimeout(timer)
      pendingRef.current = false
      setLoading(false)
      setPendingId(null)
    }
  }

  async function copy(entry) {
    try {
      await navigator.clipboard.writeText(entry.answer)
      setCopied(entry.id)
      clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopied(null), 2000)
    } catch { setCopied('failed') }
  }

  function newSession() {
    if (pendingRef.current) return
    setEntries([]); setSelected(null); setShowEvidence(false); setError(null); setQuestion(''); setShowLibrary(false)
    inputRef.current?.focus()
  }

  const active = entries.find(entry => entry.id === selected)
  const passages = active?.retrieved_context || []
  const citedIds = new Set((active?.citations || []).map(item => item.id))

  return <div className="workspace">
    <a className="skip-link" href="#main">Skip to workspace</a>
    <dialog ref={howItWorksRef} className="how-dialog" aria-labelledby="how-title" aria-describedby="how-intro">
      <div className="how-heading"><h2 id="how-title">How it works</h2><button className="close-sources" aria-label="Close explanation" onClick={() => howItWorksRef.current?.close()}>×</button></div>
      <p id="how-intro">From your documents to an answer you can explore. Built using retrieval-augmented generation (RAG).</p>
      <figure className="architecture" aria-labelledby="architecture-title">
        <figcaption id="architecture-title">The system at a glance</figcaption>
        <p className="flow-label">1. Prepare the index <span>When documents change</span></p>
        <ol className="architecture-flow index-flow" aria-label="Document indexing flow">
          <li><strong>Documents</strong><span>System design notes</span></li>
          <li><strong>Split &amp; embed</strong><span>Hugging Face model</span></li>
          <li className="index-node"><strong>Vector index</strong><span>FAISS</span></li>
        </ol>
        <p className="flow-label">2. Answer a question <span>Each request</span></p>
        <ol className="architecture-flow question-flow" aria-label="Question answering flow">
          <li><strong>Your question</strong><span>React</span></li>
          <li className="index-node"><strong>Find passages</strong><span>FastAPI + FAISS</span></li>
          <li><strong>Generate answer</strong><span>OpenRouter model</span></li>
          <li><strong>Answer + sources</strong><span>React</span></li>
        </ol>
        <p className="flow-note">Your question is embedded to search the saved index. Matching passages give the model context for its answer.</p>
      </figure>
      <ol className="how-steps">
        <li><div><h3>Prepare the library</h3><p>Text documents are split into overlapping passages. An embedding model turns each passage into a numerical representation of its meaning, stored in a local FAISS index.</p></div></li>
        <li><div><h3>Find relevant passages</h3><p>Your question is embedded with the same model. FAISS searches for similar passages, and a distance cutoff filters out weaker matches.</p></div></li>
        <li><div><h3>Build a grounded answer</h3><p>FastAPI sends the question and retrieved passages to a model through OpenRouter. The model is instructed to use only this context, cite its sources, and say when there is not enough information.</p></div></li>
        <li><div><h3>Explore the evidence</h3><p>React displays the answer with numbered references. Open Sources to read the retrieved excerpts and see which ones the model cited.</p></div></li>
      </ol>
      <p className="how-caveat">Sources make an answer inspectable, not automatically verified. Check the excerpts for important details.</p>
      <div className="how-stack"><span>Built with</span><p>React · FastAPI · LangChain · FAISS · Hugging Face embeddings · OpenRouter</p></div>
    </dialog>
    <div className="main-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={event => { event.preventDefault(); newSession() }}><span className="brand-mark"><Icon name="book" size={19} /></span><span>Knowledge Assistant</span></a>
        <nav className="header-actions" aria-label="Workspace navigation">
          <button className="header-link how-link" aria-haspopup="dialog" onClick={() => howItWorksRef.current?.showModal()}>How it works</button>
          <button aria-label={showLibrary ? 'Back to questions' : 'Open library'} className={showLibrary ? 'header-link active' : 'header-link'} onClick={() => { setShowLibrary(!showLibrary); setShowEvidence(false) }}>{showLibrary ? 'Ask' : 'Library'}</button>
          <button className="new-session" aria-label="New session" onClick={newSession} disabled={loading}><Icon name="plus" size={16} /><span>New session</span></button>
          <button className="theme-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}><Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} /></button>
        </nav>
      </header>
      <main id="main" className={`main ${entries.length && !showLibrary ? 'has-results' : ''}`}>
        {showLibrary ? <section className="library-view"><h1>Your source library</h1><p className="intro">{documents.length ? `${documents.length} system design notes` : "System design notes"} that give your answers context.</p>
          {documents.length ? <div className="document-grid">{documents.map((document) => <article className="document-card" key={document.name}><Icon name="file" /><h2>{document.title}</h2><code>{document.name}</code></article>)}</div> : <p className="collection-empty">The source collection is unavailable. Start the API to load the document list.</p>}
        </section> : <>
          {entries.length === 0 ? <section className="welcome">
            <span className="welcome-icon"><Icon name="book" size={25} /></span>
            <h1>Ask and learn<br />system design.</h1>
            <p className="intro">Understand concepts through document-backed answers, with sources you can verify.</p>
          </section> : <div className="results-layout"><section className="conversation" aria-label="Questions and answers" aria-live="polite" aria-busy={loading}>
            
            {entries.map((entry) => <article className="answer-entry" key={entry.id}>
              <h2>{entry.question}</h2>
              {entry.answer ? <><div className="answer-label"><Icon name="book" size={16} /> Answer {Number.isFinite(entry.latency_ms) && <span>{(entry.latency_ms / 1000).toFixed(1)}s</span>}</div><Markdown>{entry.answer}</Markdown><div className="answer-actions"><button className={selected === entry.id && showEvidence ? 'selected' : ''} aria-expanded={selected === entry.id && showEvidence} aria-controls="answer-evidence" onClick={() => { setSelected(entry.id); setShowEvidence(selected === entry.id ? !showEvidence : true) }}><Icon name="file" size={15} /> Sources ({entry.retrieved_context.length})</button><button onClick={() => copy(entry)}><Icon name="copy" size={15} />{copied === entry.id ? 'Copied' : 'Copy answer'}</button></div></> : entry.id === pendingId ? <div className="thinking" role="status"><span className="loading-dot" /> Finding an answer…</div> : <div className="saved-question"><p className="muted">This question is saved.</p><button onClick={() => submit(entry.question, entry.id)} disabled={loading}>Retry this question ↻</button></div>}
            </article>)}<div ref={bottomRef} />
          </section>{showEvidence && <aside id="answer-evidence" className="evidence-panel" aria-label="Answer sources"><div className="evidence-heading"><h2>Sources</h2><button className="close-sources" onClick={() => setShowEvidence(false)} aria-label="Close sources">×</button></div><p className="evidence-intro">Retrieved passages for this answer. Cited sources are marked below.</p>
            {passages.length ? passages.map(passage => <details className="passage" key={passage.id} ><summary><span className="citation-number">{passage.id}</span><span>{passage.source.replace(/\.txt$/, '').replaceAll('_', ' ')}</span></summary><span className={`citation-status ${citedIds.has(passage.id) ? 'is-cited' : ''}`}>{citedIds.has(passage.id) ? 'CITED IN ANSWER' : 'RETRIEVED CONTEXT'}</span><blockquote>{passage.excerpt}</blockquote><div className="distance">L2 distance <span>{passage.distance}</span></div></details>) : <div className="evidence-empty"><Icon name="book" size={28} /><p>{active ? 'No supporting passages returned for this answer.' : 'Evidence will appear here when your answer is ready.'}</p></div>}
            <details className="source-note"><summary>About these sources</summary><p>A citation means the model referenced a passage; it does not verify every claim. Lower L2 distance means a closer match, not confidence.</p></details>
          </aside>}</div>}
          <div className="composer-wrap">{error && <div className="error-banner" role="alert"><span>{error.message}</span><button onClick={() => submit(error.question, error.id)} disabled={loading}>Retry question ↻</button></div>}
            <form ref={formRef} className="composer" onSubmit={event => { event.preventDefault(); submit(question, error?.question === question.trim() ? error.id : null) }}>
              <label htmlFor="question" className="visually-hidden">Your question</label><div className="composer-row"><textarea ref={inputRef} id="question" rows="2" maxLength={1000} placeholder="Ask a system design question…" value={question} onChange={event => setQuestion(event.target.value)} disabled={loading} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); formRef.current?.requestSubmit() } }} /><button className="send-button" type="submit" disabled={loading || !question.trim()} aria-label={loading ? 'Generating answer' : 'Ask question'}>{loading ? 'Thinking…' : 'Ask'}<Icon name="arrow" size={19} /></button></div>
              <div className="composer-meta"><span>Enter to ask · Shift + Enter for a new line</span><span>{question.length}/1000</span></div>
            </form>
            {entries.length === 0 && <div className="suggestions" aria-label="Suggested questions"><span>Try asking</span>{TOPICS.slice(0, 3).map(topic => <button key={topic.tag} onClick={() => { setQuestion(topic.question); inputRef.current?.focus() }}>{topic.question}<Icon name="arrow" size={13} /></button>)}</div>}
            <p className="below-composer">Learn from your documents. Verify the details in the sources.</p>
          </div>
        </>}
        {copied === 'failed' && <p role="status">Clipboard unavailable. Select the answer text to copy it.</p>}
      </main>
    </div>
  </div>
}
