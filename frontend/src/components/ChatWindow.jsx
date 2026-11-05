import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Send, Paperclip, Sparkles, Bot, User,
  FileText, History, X, PenSquare, Volume2, VolumeX,
  Mic, MicOff, ChevronDown, Copy, Check, Zap
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const LANG_CODES = { en: 'en-IN', te: 'te-IN', kn: 'kn-IN', hi: 'hi-IN' }

function useVoice(lang) {
  const [listening, setListening]   = useState(false)
  const [speaking, setSpeaking]     = useState(false)
  const [ttsOn, setTtsOn]           = useState(true)
  const [interimTxt, setInterimTxt] = useState('')
  const recRef                      = useRef(null)
  const supported                   = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window

  useEffect(() => () => {
    recRef.current?.stop()
    window.speechSynthesis?.cancel()
  }, [])

  useEffect(() => {
    if (listening) { recRef.current?.stop(); setListening(false); setInterimTxt('') }
  }, [lang])

  function startSTT(onFinal) {
    if (!supported) return
    window.speechSynthesis?.cancel(); setSpeaking(false)
    const SR  = window.SpeechRecognition || window.webkitSpeechRecognition
    const rec = new SR()
    rec.lang           = LANG_CODES[lang] || 'en-IN'
    rec.interimResults = true
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      let interim = '', final = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) final += t; else interim += t
      }
      setInterimTxt(interim)
      if (final) { setInterimTxt(''); onFinal(final) }
    }
    rec.onerror = () => { setListening(false); setInterimTxt('') }
    rec.onend   = () => { setListening(false); setInterimTxt('') }
    rec.start(); recRef.current = rec; setListening(true)
  }

  function stopSTT() { recRef.current?.stop(); setListening(false); setInterimTxt('') }

  function speak(text) {
    if (!ttsOn || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const u   = new SpeechSynthesisUtterance(text.slice(0, 500))
    u.lang    = LANG_CODES[lang] || 'en-IN'
    u.rate    = 0.92; u.pitch = 1.0
    const voices = window.speechSynthesis.getVoices()
    const langCode = LANG_CODES[lang] || 'en-IN'
    const voice = voices.find(v => v.lang === langCode)
              || voices.find(v => v.lang.startsWith(langCode.split('-')[0]))
              || voices.find(v => v.lang.startsWith('en'))
    if (voice) u.voice = voice
    u.onstart = () => setSpeaking(true)
    u.onend   = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
  }

  function stopSpeaking() { window.speechSynthesis?.cancel(); setSpeaking(false) }

  return { listening, speaking, ttsOn, setTtsOn, interimTxt, supported, startSTT, stopSTT, speak, stopSpeaking }
}

// Markdown-like renderer for AI responses
function MessageText({ text }) {
  const lines = text.split('\n')
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        if (line.startsWith('## ')) return <p key={i} className="font-semibold text-white text-sm mt-1">{line.slice(3)}</p>
        if (line.startsWith('# '))  return <p key={i} className="font-bold text-white mt-1">{line.slice(2)}</p>
        if (line.match(/^\d+\.\s/)) return (
          <div key={i} className="flex items-start gap-2">
            <span className="w-4 h-4 rounded-full bg-blue-500/20 text-blue-300 text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5 font-semibold">
              {line.match(/^(\d+)/)[1]}
            </span>
            <span>{line.replace(/^\d+\.\s/, '')}</span>
          </div>
        )
        if (line.startsWith('• ') || line.startsWith('- ') || line.startsWith('* ')) return (
          <div key={i} className="flex items-start gap-2">
            <span className="w-1 h-1 rounded-full bg-blue-400 flex-shrink-0 mt-2" />
            <span>{line.slice(2)}</span>
          </div>
        )
        if (line === '') return <div key={i} className="h-1" />
        return <p key={i}>{line}</p>
      })}
    </div>
  )
}

export default function ChatWindow({ user }) {
  const { tr, lang } = useLang()
  const voice        = useVoice(lang)

  const suggestions = [
    tr('chat_suggestion1'),
    tr('chat_suggestion2'),
    tr('chat_suggestion3'),
    tr('chat_suggestion4'),
    'What documents do I need for PM Mudra Yojana?',
    'How to get Ayushman Bharat card?',
  ]

  const makeGreeting = () => ({
    id: 'greeting', role: 'ai',
    text: tr('chat_greeting'),
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  })

  const [messages, setMessages]        = useState([makeGreeting()])
  const [input, setInput]              = useState('')
  const [typing, setTyping]            = useState(false)
  const [historyLoading, setHistLoad]  = useState(false)
  const [showHistory, setShowHistory]  = useState(false)
  const [showSuggestions, setShowSugg] = useState(true)
  const [copiedId, setCopiedId]        = useState(null)
  const bottomRef                      = useRef(null)
  const inputRef                       = useRef(null)
  const containerRef                   = useRef(null)

  useEffect(() => { setMessages([makeGreeting()]) }, [lang])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, typing])

  // Hide suggestions after first user message
  const hasUserMessage = messages.some(m => m.role === 'user')
  useEffect(() => { if (hasUserMessage) setShowSugg(false) }, [hasUserMessage])

  const handleNewChat = () => {
    setMessages([makeGreeting()])
    setInput('')
    setShowHistory(false)
    setShowSugg(true)
    voice.stopSpeaking()
    inputRef.current?.focus()
  }

  const loadHistory = useCallback(async () => {
    setHistLoad(true)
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
        setShowSugg(false)
      }
    } catch { /* ignore */ }
    setHistLoad(false)
  }, [user, lang])

  const copyMessage = (id, text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  const sendMessage = async (text) => {
    const msg = (text || input).trim()
    if (!msg || typing) return
    setInput('')
    setShowSugg(false)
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
      const aiText = data.response || tr('error_general')
      const aiMsg  = {
        id: Date.now() + 1, role: 'ai', text: aiText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
      setMessages(prev => [...prev, aiMsg])
      // Auto-speak AI response
      if (voice.ttsOn) voice.speak(aiText)
    } catch {
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'ai',
        text: "I'm here to help! Based on your query, I recommend checking the eligibility section for personalised scheme recommendations.",
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }])
    }
  }

  const handleVoiceInput = (transcript) => {
    setInput(transcript)
    // Auto-send after short delay
    setTimeout(() => sendMessage(transcript), 400)
  }

  return (
    <div className="flex flex-col h-full min-h-0" ref={containerRef}>

      {/* ── Header ── */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 flex-shrink-0 bg-[#0D1117]/50 backdrop-blur-sm">
        <div className="w-9 h-9 rounded-xl btn-primary flex items-center justify-center glow-blue flex-shrink-0">
          <Bot size={17} className="text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-semibold text-sm leading-tight">{tr('chat_title')}</h2>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            <span className="text-[11px] text-emerald-400">{tr('chat_online')}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className="hidden sm:flex items-center text-[11px] text-slate-500 bg-white/5 border border-white/8 px-2.5 py-1 rounded-full gap-1">
            <Sparkles size={10} className="text-purple-400" />{tr('chat_nlp')}
          </span>
          <span className="hidden sm:flex items-center text-[11px] text-slate-500 bg-white/5 border border-white/8 px-2.5 py-1 rounded-full gap-1">
            <FileText size={10} className="text-blue-400" />Doc-aware
          </span>

          {/* TTS toggle */}
          <button
            onClick={() => { voice.setTtsOn(v => !v); if (voice.speaking) voice.stopSpeaking() }}
            title={voice.ttsOn ? 'Mute voice responses' : 'Enable voice responses'}
            className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-all cursor-pointer
              ${voice.ttsOn
                ? 'text-blue-300 bg-blue-500/10 border-blue-400/30'
                : 'text-slate-500 bg-white/5 border-white/8 hover:text-slate-300'}`}
          >
            {voice.ttsOn ? <Volume2 size={11} /> : <VolumeX size={11} />}
            <span className="hidden xs:inline">{voice.ttsOn ? 'Voice On' : 'Voice Off'}</span>
          </button>

          <button
            onClick={() => setShowHistory(v => !v)}
            className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-all cursor-pointer
              ${showHistory ? 'text-blue-300 bg-blue-500/10 border-blue-400/30' : 'text-slate-500 bg-white/5 border-white/8 hover:text-slate-300'}`}
          >
            <History size={11} /><span className="hidden xs:inline">History</span>
          </button>

          <button
            onClick={handleNewChat}
            className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border border-white/8 bg-white/5 text-slate-400 hover:text-white hover:border-blue-400/30 hover:bg-blue-500/5 transition-all cursor-pointer"
          >
            <PenSquare size={11} /><span className="hidden xs:inline">New</span>
          </button>
        </div>
      </div>

      {/* ── History panel ── */}
      {showHistory && (
        <div className="mx-4 mt-3 bg-blue-500/5 border border-blue-500/20 rounded-xl p-4 fade-in-down flex-shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-blue-300 font-medium flex items-center gap-1.5">
              <History size={12} /> Chat History
            </span>
            <button onClick={() => setShowHistory(false)} className="text-slate-500 hover:text-white cursor-pointer"><X size={13} /></button>
          </div>
          <p className="text-xs text-slate-500 mb-3">Load your previous conversations from the server.</p>
          <button onClick={loadHistory} disabled={historyLoading}
            className="btn-primary text-white text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
            {historyLoading
              ? <><span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" /> Loading…</>
              : <><History size={12} /> Load History</>}
          </button>
        </div>
      )}

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
        {messages.map((msg, idx) => (
          <div
            key={msg.id}
            className={`flex gap-2.5 fade-in-up ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            style={{ animationDelay: `${Math.min(idx * 0.03, 0.2)}s` }}
          >
            <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5
              ${msg.role === 'ai' ? 'btn-primary' : 'bg-slate-700'}`}>
              {msg.role === 'ai' ? <Bot size={13} className="text-white" /> : <User size={13} className="text-white" />}
            </div>

            <div className={`flex flex-col gap-1 group ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              style={{ maxWidth: 'min(76%, 520px)' }}>
              <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words
                ${msg.role === 'user'
                  ? 'chat-user text-white rounded-tr-sm'
                  : 'chat-ai text-slate-200 rounded-tl-sm'}
                ${msg.fromHistory ? 'opacity-70' : ''}`}>
                {msg.role === 'ai' ? <MessageText text={msg.text} /> : msg.text}
              </div>

              {/* Message actions */}
              <div className={`flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <span className="text-[10px] text-slate-600">{msg.time}</span>
                {msg.role === 'ai' && (
                  <>
                    <button onClick={() => copyMessage(msg.id, msg.text)}
                      className="text-[10px] text-slate-600 hover:text-slate-400 flex items-center gap-1 cursor-pointer transition-colors">
                      {copiedId === msg.id ? <><Check size={9} className="text-emerald-400" /> Copied</> : <><Copy size={9} /> Copy</>}
                    </button>
                    <button onClick={() => voice.speak(msg.text)}
                      className="text-[10px] text-slate-600 hover:text-blue-400 flex items-center gap-1 cursor-pointer transition-colors">
                      <Volume2 size={9} /> Speak
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex gap-2.5 fade-in-up">
            <div className="w-7 h-7 rounded-xl btn-primary flex items-center justify-center flex-shrink-0">
              <Bot size={13} className="text-white" />
            </div>
            <div className="chat-ai px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-2">
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              <span className="text-xs text-slate-500 ml-1">CivicAI is thinking…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Suggestion chips ── */}
      {showSuggestions && (
        <div className="px-4 pb-2 flex-shrink-0 fade-in-up">
          <p className="text-[10px] text-slate-600 mb-2 flex items-center gap-1">
            <Sparkles size={9} className="text-purple-400" /> Suggested questions
          </p>
          <div className="flex gap-2 flex-wrap">
            {suggestions.slice(0, 4).map((s) => (
              <button key={s} onClick={() => sendMessage(s)}
                className="text-[11px] text-blue-300 bg-white/5 border border-white/8 px-3 py-1.5 rounded-full hover:border-blue-400/40 hover:text-blue-200 hover:bg-blue-500/5 transition-all cursor-pointer">
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Speaking indicator ── */}
      {voice.speaking && (
        <div className="px-4 flex-shrink-0 fade-in-up">
          <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl px-3 py-2 mb-2">
            <Volume2 size={12} className="text-blue-400 glow-pulse" />
            <span className="text-xs text-blue-300">Speaking… </span>
            <button onClick={voice.stopSpeaking} className="ml-auto text-xs text-slate-500 hover:text-white cursor-pointer">
              <X size={11} />
            </button>
          </div>
        </div>
      )}

      {/* ── Input bar ── */}
      <div className="px-4 pb-4 pt-2 border-t border-white/5 flex-shrink-0">
        {voice.listening && (
          <div className="mb-2 flex items-center gap-2 text-xs px-1 fade-in-down">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
            <span className="text-red-400">{voice.interimTxt || 'Listening… speak now'}</span>
          </div>
        )}
        <div className={`relative flex items-center gap-2 bg-white/4 border rounded-2xl px-3 py-2.5 transition-all
          ${voice.listening
            ? 'border-red-400/50 shadow-[0_0_16px_rgba(248,113,113,0.2)]'
            : 'border-white/8 focus-within:border-blue-500/40 focus-within:bg-blue-500/3 focus-within:shadow-[0_0_12px_rgba(99,179,237,0.1)]'}`}>

          <button className="text-slate-500 hover:text-blue-400 transition-colors cursor-pointer flex-shrink-0">
            <Paperclip size={17} />
          </button>

          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder={voice.listening ? 'Listening…' : tr('chat_placeholder')}
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none min-w-0"
          />

          {/* Voice controls */}
          {voice.supported && (
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* TTS stop */}
              {voice.speaking && (
                <button onClick={voice.stopSpeaking}
                  className="w-7 h-7 rounded-lg bg-blue-500/15 flex items-center justify-center text-blue-400 hover:bg-blue-500/25 cursor-pointer transition-all glow-pulse">
                  <VolumeX size={13} />
                </button>
              )}

              {/* Mic */}
              <button
                onClick={() => voice.listening ? voice.stopSTT() : voice.startSTT(handleVoiceInput)}
                title={voice.listening ? 'Stop' : 'Voice input'}
                className={`relative w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer
                  ${voice.listening
                    ? 'bg-red-500/20 text-red-400'
                    : 'text-slate-500 hover:text-purple-400 hover:bg-purple-500/10'}`}
              >
                {voice.listening
                  ? <><MicOff size={15} /><span className="absolute inset-0 rounded-xl border border-red-400/60 animate-ping" /></>
                  : <Mic size={15} />}
              </button>
            </div>
          )}

          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || typing}
            className="w-8 h-8 btn-primary rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0 disabled:opacity-40 transition-all"
          >
            <Send size={13} className="text-white" />
          </button>
        </div>

        <p className="text-[10px] text-slate-700 text-center mt-2">
          CivicAI · AI answers may not be fully accurate · Always verify with official portals
        </p>
      </div>
    </div>
  )
}
