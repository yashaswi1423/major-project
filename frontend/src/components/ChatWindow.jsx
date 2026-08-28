import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Send, Mic, MicOff, Paperclip, Sparkles, Bot, User,
  FileText, History, X, PenSquare
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

export default function ChatWindow({ user }) {
  const { tr, lang } = useLang()

  const suggestions = [
    tr('chat_suggestion1'),
    tr('chat_suggestion2'),
    tr('chat_suggestion3'),
    tr('chat_suggestion4'),
  ]

  const makeGreeting = () => ({
    id: 'greeting', role: 'ai',
    text: tr('chat_greeting'),
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  })

  const [messages, setMessages]          = useState([makeGreeting()])
  const [input, setInput]                = useState('')
  const [typing, setTyping]              = useState(false)
  const [historyLoading, setHistLoading] = useState(false)
  const [showHistory, setShowHistory]    = useState(false)
  const [listening, setListening]        = useState(false)
  const [voiceSupported]                 = useState(
    () => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
  )
  const recognitionRef = useRef(null)
  const bottomRef      = useRef(null)
  const inputRef       = useRef(null)

  // Re-init greeting on lang change
  useEffect(() => {
    setMessages([makeGreeting()])
  }, [lang])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  // ── New Chat ─────────────────────────────────────────────────────────────
  const handleNewChat = () => {
    setMessages([makeGreeting()])
    setInput('')
    setShowHistory(false)
    inputRef.current?.focus()
  }

  // ── Load chat history ─────────────────────────────────────────────────────
  const loadHistory = useCallback(async () => {
    setHistLoading(true)
    try {
      const uid = user?.user_id || 'default_user'
      const res  = await fetch(`/api/chat/history?user_id=${uid}`)
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((m, i) => ({
          id: `hist_${i}`,
          role: m.role === 'ai' ? 'ai' : 'user',
          text: m.message,
          time: m.timestamp ? m.timestamp.slice(11, 16) : '',
          fromHistory: true,
        }))
        setMessages([makeGreeting(), ...mapped])
        setShowHistory(false)
      }
    } catch { /* ignore */ }
    setHistLoading(false)
  }, [user, lang])

  // ── Voice input ───────────────────────────────────────────────────────────
  const toggleVoice = () => {
    if (!voiceSupported) return
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SpeechRecognition()
    rec.lang = lang === 'te' ? 'te-IN' : lang === 'kn' ? 'kn-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (e) => { setInput(e.results[0][0].transcript); setListening(false) }
    rec.onerror = () => setListening(false)
    rec.onend   = () => setListening(false)
    rec.start()
    recognitionRef.current = rec
    setListening(true)
  }

  // ── Send message ──────────────────────────────────────────────────────────
  const sendMessage = async (text) => {
    const msg = (text || input).trim()
    if (!msg) return
    setInput('')
    const userMsg = {
      id: Date.now(), role: 'user', text: msg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
    setMessages(prev => [...prev, userMsg])
    setTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, lang, user_id: user?.user_id || 'default_user' })
      })
      const data = await res.json()
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'ai',
        text: data.response || tr('error_general'),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }])
    } catch {
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'ai',
        text: "I'm here to help! Based on your query, I recommend checking the eligibility section for personalised scheme recommendations.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }])
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0">

      {/* ── Header ── */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 flex-shrink-0">
        {/* Bot icon */}
        <div className="w-9 h-9 rounded-xl btn-primary flex items-center justify-center glow-blue flex-shrink-0">
          <Bot size={17} className="text-white" />
        </div>

        {/* Title */}
        <div className="min-w-0">
          <h2 className="text-white font-semibold text-sm leading-tight">{tr('chat_title')}</h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            <span className="text-[11px] text-emerald-400">{tr('chat_online')}</span>
          </div>
        </div>

        {/* Right-side actions */}
        <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
          {/* Badges — hidden on very small screens */}
          <span className="hidden sm:flex items-center text-[11px] text-slate-500 bg-white/5 border border-white/8 px-2.5 py-1 rounded-full gap-1">
            <Sparkles size={10} className="text-purple-400" />
            {tr('chat_nlp')}
          </span>
          <span className="hidden sm:flex items-center text-[11px] text-slate-500 bg-white/5 border border-white/8 px-2.5 py-1 rounded-full gap-1">
            <FileText size={10} className="text-blue-400" />
            Doc-aware
          </span>

          {/* History */}
          <button
            onClick={() => setShowHistory(v => !v)}
            title="Load chat history"
            className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-all cursor-pointer
              ${showHistory
                ? 'text-blue-300 bg-blue-500/10 border-blue-400/30'
                : 'text-slate-500 bg-white/5 border-white/8 hover:text-slate-300'}`}
          >
            <History size={11} />
            <span className="hidden xs:inline">History</span>
          </button>

          {/* New Chat */}
          <button
            onClick={handleNewChat}
            title="New chat"
            className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border border-white/8 bg-white/5 text-slate-400 hover:text-white hover:border-blue-400/30 hover:bg-blue-500/5 transition-all cursor-pointer"
          >
            <PenSquare size={11} />
            <span className="hidden xs:inline">New Chat</span>
          </button>
        </div>
      </div>

      {/* ── History panel ── */}
      {showHistory && (
        <div className="mx-4 mt-3 bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 fade-in-up flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-blue-300 font-medium flex items-center gap-1.5">
              <History size={12} /> Chat History
            </span>
            <button onClick={() => setShowHistory(false)} className="text-slate-500 hover:text-white cursor-pointer">
              <X size={13} />
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-3">Load your previous conversations from the server.</p>
          <button
            onClick={loadHistory}
            disabled={historyLoading}
            className="btn-primary text-white text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {historyLoading
              ? <><span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" /> Loading…</>
              : <><History size={12} /> Load History</>}
          </button>
        </div>
      )}

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 fade-in-up ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            {/* Avatar */}
            <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5
              ${msg.role === 'ai' ? 'btn-primary' : 'bg-slate-700'}`}>
              {msg.role === 'ai'
                ? <Bot size={13} className="text-white" />
                : <User size={13} className="text-white" />}
            </div>

            {/* Bubble */}
            <div className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              style={{ maxWidth: 'min(72%, 480px)' }}>
              <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words
                ${msg.role === 'user'
                  ? 'chat-user text-white rounded-tr-sm'
                  : 'chat-ai text-slate-200 rounded-tl-sm'}
                ${msg.fromHistory ? 'opacity-70' : ''}`}>
                {msg.text}
              </div>
              <span className="text-[10px] text-slate-600 px-1">{msg.time}</span>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {typing && (
          <div className="flex gap-2.5 fade-in-up">
            <div className="w-7 h-7 rounded-xl btn-primary flex items-center justify-center flex-shrink-0">
              <Bot size={13} className="text-white" />
            </div>
            <div className="chat-ai px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Suggestion chips ── */}
      <div className="px-4 pb-2 flex gap-2 flex-wrap flex-shrink-0">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => sendMessage(s)}
            className="text-[11px] text-blue-300 bg-white/5 border border-white/8 px-3 py-1.5 rounded-full hover:border-blue-400/40 hover:text-blue-200 hover:bg-blue-500/5 transition-all cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {/* ── Input bar ── */}
      <div className="px-4 pb-4 pt-2 border-t border-white/5 flex-shrink-0">
        {listening && (
          <div className="mb-2 flex items-center gap-2 text-xs text-red-400 px-1 fade-in-up">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
            Listening… speak now
          </div>
        )}
        <div className={`flex items-center gap-2 bg-white/4 border rounded-2xl px-3 py-2.5 transition-all
          ${listening
            ? 'border-red-400/40 shadow-[0_0_12px_rgba(248,113,113,0.15)]'
            : 'border-white/8 focus-within:border-blue-500/40 focus-within:bg-blue-500/3'}`}>
          {/* Attachment */}
          <button className="text-slate-500 hover:text-blue-400 transition-colors cursor-pointer flex-shrink-0">
            <Paperclip size={17} />
          </button>

          {/* Text input */}
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder={listening ? 'Listening…' : tr('chat_placeholder')}
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none min-w-0"
          />

          {/* Voice */}
          {voiceSupported && (
            <button
              onClick={toggleVoice}
              title={listening ? 'Stop listening' : 'Voice input'}
              className={`flex-shrink-0 transition-colors cursor-pointer
                ${listening ? 'text-red-400 animate-pulse' : 'text-slate-500 hover:text-purple-400'}`}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
          )}

          {/* Send */}
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim()}
            className="w-8 h-8 btn-primary rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0 disabled:opacity-40"
          >
            <Send size={13} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}
