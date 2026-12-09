import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Send, Paperclip, Bot, User, FileText, History, X,
  PenSquare, Volume2, VolumeX, Mic, MicOff, Copy, Check
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'
import { apiFetch, apiJson } from '../api'
import MessageText from './MessageText'

const LANG_CODES = { en: 'en-IN', te: 'te-IN', kn: 'kn-IN', hi: 'hi-IN' }

// Script detection — detects language from text content (like Gemini Live)
function detectScriptLang(text) {
  const teluguChars  = (text.match(/[\u0C00-\u0C7F]/g) || []).length
  const kannadaChars = (text.match(/[\u0C80-\u0CFF]/g) || []).length
  const hindiChars   = (text.match(/[\u0900-\u097F]/g) || []).length
  const total = text.length || 1
  if (teluguChars  / total > 0.15) return 'te-IN'
  if (kannadaChars / total > 0.15) return 'kn-IN'
  if (hindiChars   / total > 0.15) return 'hi-IN'
  return 'en-IN'
}

// Voice error messages
const VOICE_ERRORS = {
  'not-allowed':    'Microphone permission denied. Allow mic access in your browser settings.',
  'audio-capture':  'No microphone found. Please connect a microphone.',
  'no-speech':      'No speech detected. Please try again.',
  'network':        'Network error during voice recognition.',
  'aborted':        '',
  default:          'Voice input failed. Please try again.',
}

function useVoice(lang) {
  const [listening,  setListening]  = useState(false)
  const [speaking,   setSpeaking]   = useState(false)
  const [ttsOn,      setTtsOn]      = useState(true)
  const [interimTxt, setInterimTxt] = useState('')
  const [voiceErr,   setVoiceErr]   = useState('')
  const recRef    = useRef(null)
  const supported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window

  useEffect(() => () => {
    recRef.current?.stop()
    window.speechSynthesis?.cancel()
  }, [])

  function startSTT(onFinal) {
    if (!supported) return
    window.speechSynthesis?.cancel()
    setSpeaking(false)
    setVoiceErr('')
    const SR  = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    // Use selected UI language for STT — matches Gemini Live behaviour
    rec.lang            = LANG_CODES[lang] || 'en-IN'
    rec.interimResults  = true
    rec.maxAlternatives = 1
    rec.continuous      = false

    rec.onresult = (e) => {
      let interim = '', final = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) final += t; else interim += t
      }
      setInterimTxt(interim)
      if (final) { setInterimTxt(''); onFinal(final) }
    }

    rec.onerror = (e) => {
      const msg = VOICE_ERRORS[e.error] ?? VOICE_ERRORS.default
      if (msg) setVoiceErr(msg)
      setListening(false); setInterimTxt('')
    }

    rec.onend = () => { setListening(false); setInterimTxt('') }
    rec.start()
    recRef.current = rec
    setListening(true)
  }

  function stopSTT() { recRef.current?.stop(); setListening(false); setInterimTxt('') }

  function speak(text) {
    if (!ttsOn || !window.speechSynthesis) return
    window.speechSynthesis.cancel()

    // Auto-detect language from the text itself — like Gemini Live natively follows language
    const detectedLang = detectScriptLang(text)

    // Clean text: remove URLs, markdown, symbols that break TTS
    const cleanText = text
      .replace(/https?:\/\/[^\s]+/g, '')
      .replace(/[*#`_~[\]]/g, '')
      .replace(/📞|🌐|✓|✗|→|•|·|—|★|✔/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 700)

    if (!cleanText) return

    const doSpeak = () => {
      const u    = new SpeechSynthesisUtterance(cleanText)
      u.lang     = detectedLang
      u.rate     = 0.88
      u.pitch    = 1.05
      u.volume   = 1.0

      const voices = window.speechSynthesis.getVoices()
      const voice  =
        voices.find(v => v.lang === detectedLang && v.localService) ||
        voices.find(v => v.lang === detectedLang) ||
        voices.find(v => v.lang.startsWith(detectedLang.split('-')[0]) && v.localService) ||
        voices.find(v => v.lang.startsWith(detectedLang.split('-')[0])) ||
        voices.find(v => v.lang.startsWith('en') && v.default) ||
        voices[0]

      if (voice) u.voice = voice
      u.onstart = () => setSpeaking(true)
      u.onend   = () => setSpeaking(false)
      u.onerror = () => setSpeaking(false)
      window.speechSynthesis.speak(u)
    }

    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak()
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        doSpeak()
        window.speechSynthesis.onvoiceschanged = null
      }
    }
  }

  function stopSpeaking() { window.speechSynthesis?.cancel(); setSpeaking(false) }

  return { listening, speaking, ttsOn, setTtsOn, interimTxt, voiceErr, setVoiceErr, supported, startSTT, stopSTT, speak, stopSpeaking }
}

// Remount the chat when the UI language changes: fresh greeting, voice reset
export default function ChatWindow(props) {
  const { lang } = useLang()
  return <ChatPanel key={lang} {...props} />
}

function ChatPanel({ user, setActive }) {
  const { tr, lang } = useLang()
  const voice        = useVoice(lang)

  const suggestions = [
    tr('chat_suggestion1'),
    tr('chat_suggestion2'),
    tr('chat_suggestion3'),
    tr('chat_suggestion4'),
    'What documents do I need for PM Mudra Yojana?',
    'How do I apply for a passport?',
  ]

  const makeGreeting = () => ({
    id:   'greeting',
    role: 'ai',
    text: tr('chat_greeting'),
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  })

  const [messages,        setMessages]   = useState([makeGreeting()])
  const [input,           setInput]      = useState('')
  const [typing,          setTyping]     = useState(false)
  const [histLoading,     setHistLoad]   = useState(false)
  const [showHistory,     setShowHist]   = useState(false)
  const [showSuggestions, setShowSugg]   = useState(true)
  const [copiedId,        setCopiedId]   = useState(null)
  const [aiState,         setAiState]    = useState('checking')
  const bottomRef  = useRef(null)
  const msgCounter = useRef(0)
  const newId      = () => `msg_${++msgCounter.current}`
  const inputRef   = useRef(null)

  // Real AI status (OpenRouter key valid?) — refreshed after every reply
  const refreshAiStatus = useCallback(() => {
    fetch('/api/health')
      .then(r => r.json())
      .then(d => setAiState(d.ai_status === 'ok' ? 'online' : 'offline'))
      .catch(() => setAiState('offline'))
  }, [])
  useEffect(() => { refreshAiStatus() }, [refreshAiStatus])

  // Auto-scroll
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, typing])

  function handleNewChat() {
    setMessages([makeGreeting()])
    setInput('')
    setShowHist(false)
    setShowSugg(true)
    voice.stopSpeaking()
    inputRef.current?.focus()
  }

  const loadHistory = useCallback(async () => {
    setHistLoad(true)
    try {
      const res  = await apiFetch('/api/chat/history')
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((m, i) => ({
          id:          `hist_${i}`,
          role:        m.role === 'ai' ? 'ai' : 'user',
          text:        m.message,
          time:        m.timestamp ? m.timestamp.slice(11, 16) : '',
          fromHistory: true,
        }))
        setMessages([makeGreeting(), ...mapped])
        setShowHist(false)
        setShowSugg(false)
      }
    } catch { /* ignore */ }
    setHistLoad(false)
  }, [user?.user_id, lang])  // eslint-disable-line react-hooks/exhaustive-deps

  function copyMessage(id, text) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  async function sendMessage(text) {
    const msg = (text || input).trim()
    if (!msg || typing) return
    setInput('')
    setShowSugg(false)
    voice.setVoiceErr('')
    const userMsg = {
      id:   newId(),
      role: 'user',
      text: msg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages(prev => [...prev, userMsg])
    setTyping(true)

    try {
      const res  = await apiJson('/api/chat', 'POST', { message: msg, lang })
      const data = await res.json()
      setTyping(false)
      const aiText = data.response || data.error || tr('error_general')
      const aiMsg  = {
        id:   newId(),
        role: 'ai',
        text: aiText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages(prev => [...prev, aiMsg])
      if (voice.ttsOn) voice.speak(aiText)
      refreshAiStatus()
    } catch {
      setTyping(false)
      setMessages(prev => [...prev, {
        id:   newId(),
        role: 'ai',
        text: 'Could not reach the server. Check your connection and try again.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }])
    }
  }

  function handleVoiceInput(transcript) {
    setInput(transcript)
    setTimeout(() => sendMessage(transcript), 350)
  }

  return (
    <div className="flex flex-col h-full min-h-0">

      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 flex-shrink-0 bg-[#0D1117]/60 backdrop-blur-sm">
        <div className="w-8 h-8 rounded btn-primary flex items-center justify-center flex-shrink-0" aria-hidden="true">
          <Bot size={15} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-semibold text-sm leading-tight">{tr('chat_title')}</h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`w-1.5 h-1.5 rounded-full ${
              aiState === 'online' ? 'bg-emerald-400' : aiState === 'offline' ? 'bg-amber-400' : 'bg-slate-500'
            }`} aria-hidden="true" />
            <span
              className={`text-[11px] ${aiState === 'online' ? 'text-emerald-400' : aiState === 'offline' ? 'text-amber-400' : 'text-slate-500'}`}
              title={aiState === 'offline' ? 'The AI service is unavailable, so answers come from the built-in scheme knowledge base.' : undefined}
            >
              {tr(aiState === 'online' ? 'chat_online' : aiState === 'offline' ? 'chat_offline' : 'chat_checking')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Doc-aware badge */}
          <span className="hidden sm:flex items-center text-[11px] text-slate-500 bg-white/5 border border-white/8 px-2.5 py-1 rounded gap-1">
            <FileText size={10} className="text-blue-400" aria-hidden="true" />
            Doc-aware
          </span>

          {/* TTS toggle */}
          <button
            onClick={() => { voice.setTtsOn(v => !v); if (voice.speaking) voice.stopSpeaking() }}
            aria-label={voice.ttsOn ? 'Mute voice responses' : 'Enable voice responses'}
            className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors cursor-pointer
              ${voice.ttsOn
                ? 'text-blue-300 bg-blue-500/10 border-blue-400/30'
                : 'text-slate-500 bg-white/5 border-white/8 hover:text-slate-300'}`}
          >
            {voice.ttsOn ? <Volume2 size={11} /> : <VolumeX size={11} />}
            <span className="hidden sm:inline text-[10px]">{voice.ttsOn ? 'Voice On' : 'Voice Off'}</span>
          </button>

          {/* History */}
          <button
            onClick={() => setShowHist(v => !v)}
            aria-label="Chat history"
            aria-expanded={showHistory}
            className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded border transition-colors cursor-pointer
              ${showHistory
                ? 'text-blue-300 bg-blue-500/10 border-blue-400/30'
                : 'text-slate-500 bg-white/5 border-white/8 hover:text-slate-300'}`}
          >
            <History size={11} />
            <span className="hidden sm:inline text-[10px]">History</span>
          </button>

          {/* New chat */}
          <button
            onClick={handleNewChat}
            aria-label="Start new chat"
            className="flex items-center gap-1 text-[11px] px-2 py-1 rounded border border-white/8 bg-white/5 text-slate-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          >
            <PenSquare size={11} />
            <span className="hidden sm:inline text-[10px]">New</span>
          </button>
        </div>
      </div>

      {/* History panel */}
      {showHistory && (
        <div className="mx-4 mt-3 bg-blue-500/5 border border-blue-500/20 rounded p-4 fade-in-down flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-blue-300 font-medium flex items-center gap-1.5">
              <History size={12} /> Chat History
            </span>
            <button onClick={() => setShowHist(false)} aria-label="Close history panel" className="text-slate-500 hover:text-white cursor-pointer">
              <X size={13} />
            </button>
          </div>
          <p className="text-xs text-slate-500 mb-3">Loads your previous 50 messages from the server.</p>
          <button
            onClick={loadHistory}
            disabled={histLoading}
            className="btn-primary text-white text-xs px-4 py-2 rounded flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {histLoading
              ? <><span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" /> Loading...</>
              : <><History size={12} /> Load History</>}
          </button>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0" role="log" aria-live="polite" aria-label="Chat messages">
        {messages.map((msg, idx) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 fade-in-up ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            style={{ animationDelay: `${Math.min(idx * 0.03, 0.15)}s` }}
          >
            {/* Avatar */}
            <div className={`w-7 h-7 rounded flex items-center justify-center flex-shrink-0 mt-0.5
              ${msg.role === 'ai' ? 'btn-primary' : 'bg-slate-700'}`} aria-hidden="true">
              {msg.role === 'ai' ? <Bot size={13} className="text-white" /> : <User size={13} className="text-white" />}
            </div>

            {/* Bubble + actions */}
            <div
              className={`flex flex-col gap-1 group ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              style={{ maxWidth: 'min(82%, 520px)' }}
            >
              <div className={`px-3.5 py-2.5 rounded text-sm leading-relaxed whitespace-pre-wrap break-words
                ${msg.role === 'user' ? 'chat-user text-white' : 'chat-ai text-slate-200'}
                ${msg.fromHistory ? 'opacity-70' : ''}`}>
                {msg.role === 'ai' ? <MessageText text={msg.text} /> : msg.text}
              </div>

              {/* Timestamp + actions (show on hover) */}
              <div className={`flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <span className="text-[10px] text-slate-600">{msg.time}</span>
                {msg.role === 'ai' && (
                  <>
                    <button
                      onClick={() => copyMessage(msg.id, msg.text)}
                      aria-label="Copy message"
                      className="text-[10px] text-slate-600 hover:text-slate-300 flex items-center gap-0.5 cursor-pointer transition-colors"
                    >
                      {copiedId === msg.id
                        ? <><Check size={9} className="text-emerald-400" /> Copied</>
                        : <><Copy size={9} /> Copy</>}
                    </button>
                    <button
                      onClick={() => voice.speak(msg.text)}
                      aria-label="Read message aloud"
                      className="text-[10px] text-slate-600 hover:text-blue-400 flex items-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <Volume2 size={9} /> Speak
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {typing && (
          <div className="flex gap-2.5 fade-in-up" aria-label="CivicAI is typing">
            <div className="w-7 h-7 rounded btn-primary flex items-center justify-center flex-shrink-0" aria-hidden="true">
              <Bot size={13} className="text-white" />
            </div>
            <div className="chat-ai px-4 py-3 rounded flex items-center gap-2">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="text-xs text-slate-500 ml-1">CivicAI is thinking...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      {/* Suggestion chips */}
      {showSuggestions && (
        <div className="px-4 pb-2 flex-shrink-0 fade-in-up">
          <p className="text-[10px] text-slate-600 mb-1.5">Suggested questions</p>
          <div className="flex gap-2 flex-wrap">
            {suggestions.slice(0, 4).map((s) => (
              <button
                key={s}
                onClick={() => sendMessage(s)}
                className="text-[11px] text-blue-300 bg-white/5 border border-white/8 px-3 py-1.5 rounded hover:border-blue-400/30 hover:text-blue-200 hover:bg-blue-500/5 transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Speaking indicator */}
      {voice.speaking && (
        <div className="px-4 flex-shrink-0">
          <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded px-3 py-2 mb-2">
            <Volume2 size={12} className="text-blue-400" aria-hidden="true" />
            <span className="text-xs text-blue-300">Speaking...</span>
            <button
              onClick={voice.stopSpeaking}
              aria-label="Stop speaking"
              className="ml-auto text-xs text-slate-500 hover:text-white cursor-pointer"
            >
              <X size={11} />
            </button>
          </div>
        </div>
      )}

      {/* Voice error */}
      {voice.voiceErr && (
        <div className="px-4 flex-shrink-0">
          <div className="flex items-center justify-between bg-red-500/10 border border-red-500/20 rounded px-3 py-2 mb-2">
            <span className="text-xs text-red-400">{voice.voiceErr}</span>
            <button onClick={() => voice.setVoiceErr('')} aria-label="Dismiss error" className="text-slate-500 hover:text-white cursor-pointer ml-2">
              <X size={11} />
            </button>
          </div>
        </div>
      )}

      {/* Input bar */}
      <div className="px-4 pb-safe-4 pb-4 pt-2 border-t border-white/5 flex-shrink-0">
        {voice.listening && (
          <div className="mb-2 flex items-center gap-2 text-xs px-1 fade-in-down">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" aria-hidden="true" />
            <span className="text-red-400" aria-live="polite">
              {voice.interimTxt || 'Listening... speak now'}
            </span>
          </div>
        )}

        <div className={`flex items-center gap-2 bg-white/4 border rounded px-3 py-2.5 transition-colors
          ${voice.listening
            ? 'border-red-400/50 shadow-[0_0_12px_rgba(248,113,113,0.15)]'
            : 'border-white/8 focus-within:border-blue-500/40 focus-within:bg-blue-500/3'}`}>

          <button
            aria-label="Upload document"
            onClick={() => setActive && setActive('documents')}
            title="Upload a document to Document Vault"
            className="text-slate-500 hover:text-blue-400 transition-colors cursor-pointer flex-shrink-0"
          >
            <Paperclip size={16} />
          </button>

          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder={voice.listening ? 'Listening...' : tr('chat_placeholder')}
            aria-label={tr('chat_placeholder')}
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none min-w-0"
          />

          {/* Mic controls */}
          {voice.supported && (
            <>
              {/* Stop TTS */}
              {voice.speaking && (
                <button
                  onClick={voice.stopSpeaking}
                  aria-label="Stop speaking"
                  className="w-7 h-7 rounded bg-blue-500/15 flex items-center justify-center text-blue-400 hover:bg-blue-500/25 cursor-pointer transition-colors flex-shrink-0"
                >
                  <VolumeX size={13} />
                </button>
              )}

              {/* Mic toggle */}
              <button
                onClick={() => voice.listening ? voice.stopSTT() : voice.startSTT(handleVoiceInput)}
                aria-label={voice.listening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={voice.listening}
                className={`relative w-8 h-8 rounded flex items-center justify-center transition-colors cursor-pointer flex-shrink-0
                  ${voice.listening
                    ? 'bg-red-500/20 text-red-400'
                    : 'text-slate-500 hover:text-blue-400 hover:bg-blue-500/8'}`}
              >
                {voice.listening
                  ? <><MicOff size={15} /><span className="absolute inset-0 rounded border border-red-400/50 animate-ping" aria-hidden="true" /></>
                  : <Mic size={15} />}
              </button>
            </>
          )}

          {/* Send */}
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || typing}
            aria-label="Send message"
            className="w-8 h-8 btn-primary rounded flex items-center justify-center cursor-pointer flex-shrink-0 disabled:opacity-40 transition-colors"
          >
            <Send size={13} className="text-white" />
          </button>
        </div>

        <p className="text-[10px] text-slate-700 text-center mt-2">
          CivicAI &middot; AI responses may not be fully accurate &middot; Always verify with official portals
        </p>
      </div>
    </div>
  )
}
