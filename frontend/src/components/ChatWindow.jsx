import { useState, useRef, useEffect } from 'react'
import { Send, Mic, Paperclip, Sparkles, Bot, User } from 'lucide-react'

const suggestions = [
  'Check eligibility for PM Awas Yojana',
  'Documents required for passport',
  'How to apply for Ration Card?',
  'Scholarship schemes for students',
]

const initialMessages = [
  {
    id: 1, role: 'ai',
    text: 'Hello! I\'m your AI assistant for government services. I can help you check scheme eligibility, find required documents, and guide you through applications. How can I assist you today?',
    time: '10:00 AM'
  }
]

export default function ChatWindow() {
  const [messages, setMessages] = useState(initialMessages)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  const sendMessage = async (text) => {
    const msg = text || input.trim()
    if (!msg) return
    setInput('')
    const userMsg = { id: Date.now(), role: 'user', text: msg, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    setMessages(prev => [...prev, userMsg])
    setTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg })
      })
      const data = await res.json()
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'ai',
        text: data.response || 'I can help you with that. Please provide more details.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }])
    } catch {
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1, role: 'ai',
        text: 'I\'m here to help! Based on your query, I recommend checking the eligibility section for personalized scheme recommendations.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }])
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 p-5 border-b border-white/5">
        <div className="w-9 h-9 rounded-xl btn-primary flex items-center justify-center glow-blue">
          <Bot size={18} className="text-white" />
        </div>
        <div>
          <h2 className="text-white font-semibold text-sm">CivicAI Assistant</h2>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            <span className="text-xs text-emerald-400">Online · Powered by AI</span>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-slate-500 glass px-3 py-1 rounded-full">
            <Sparkles size={11} className="inline mr-1 text-purple-400" />
            NLP Enabled
          </span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 fade-in-up ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${msg.role === 'ai' ? 'btn-primary' : 'bg-slate-700'}`}>
              {msg.role === 'ai' ? <Bot size={15} className="text-white" /> : <User size={15} className="text-white" />}
            </div>
            <div className={`max-w-[70%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
              <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${msg.role === 'user' ? 'chat-user text-white rounded-tr-sm' : 'chat-ai text-slate-200 rounded-tl-sm'}`}>
                {msg.text}
              </div>
              <span className="text-xs text-slate-600 px-1">{msg.time}</span>
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex gap-3 fade-in-up">
            <div className="w-8 h-8 rounded-xl btn-primary flex items-center justify-center">
              <Bot size={15} className="text-white" />
            </div>
            <div className="chat-ai px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
              <span className="typing-dot w-2 h-2 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-2 h-2 rounded-full bg-blue-400 inline-block" />
              <span className="typing-dot w-2 h-2 rounded-full bg-blue-400 inline-block" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      <div className="px-5 pb-3 flex gap-2 flex-wrap">
        {suggestions.map((s) => (
          <button key={s} onClick={() => sendMessage(s)}
            className="text-xs text-blue-300 glass px-3 py-1.5 rounded-full hover:border-blue-400/40 hover:text-blue-200 transition-all cursor-pointer">
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/5">
        <div className="flex items-center gap-3 glass rounded-2xl px-4 py-3 focus-within:border-blue-500/30 focus-within:glow-blue transition-all">
          <button className="text-slate-500 hover:text-blue-400 transition-colors cursor-pointer">
            <Paperclip size={18} />
          </button>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendMessage()}
            placeholder="Ask about schemes, documents, eligibility..."
            className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none"
          />
          <button className="text-slate-500 hover:text-purple-400 transition-colors cursor-pointer">
            <Mic size={18} />
          </button>
          <button onClick={() => sendMessage()}
            className="w-8 h-8 btn-primary rounded-xl flex items-center justify-center cursor-pointer">
            <Send size={14} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}
