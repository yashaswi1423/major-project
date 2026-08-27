import { ArrowRight, MessageSquare, FileText, Star, Shield, Zap, Globe } from 'lucide-react'

const features = [
  { icon: MessageSquare, title: 'AI-Powered Chat', desc: 'Get instant answers to any government service query in plain language', color: 'text-blue-400', bg: 'bg-blue-500/10' },
  { icon: FileText, title: 'Document Vault', desc: 'Securely store and manage all your important documents in one place', color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { icon: Star, title: 'Scheme Matcher', desc: 'AI analyzes your profile and recommends schemes you actually qualify for', color: 'text-amber-400', bg: 'bg-amber-500/10' },
  { icon: Shield, title: 'Verified & Secure', desc: 'End-to-end encrypted with government-grade security standards', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
]

const chatPreview = [
  { role: 'user', text: 'Am I eligible for PM Awas Yojana?' },
  { role: 'ai', text: 'Based on your income and location, you qualify for PMAY Urban. You can get a subsidy of up to ₹2.5 lakh. Want me to guide you through the application?' },
  { role: 'user', text: 'Yes, what documents do I need?' },
]

export default function Landing({ onEnter }) {
  return (
    <div className="min-h-screen grid-bg noise-bg overflow-hidden">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-white/5 glass sticky top-0 z-50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 btn-primary rounded-lg flex items-center justify-center">
            <Zap size={15} className="text-white" />
          </div>
          <span className="font-semibold text-white">CivicAI</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 glass px-3 py-1.5 rounded-full">
            <Globe size={12} className="text-blue-400" />
            Available in 12 languages
          </div>
          <button onClick={onEnter} className="btn-primary text-white text-sm px-5 py-2 rounded-xl font-medium cursor-pointer">
            Launch App
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative flex flex-col items-center text-center px-6 pt-24 pb-20">
        {/* Glow orbs */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] orb opacity-40 pointer-events-none" />
        <div className="absolute top-20 left-1/4 w-64 h-64 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />
        <div className="absolute top-20 right-1/4 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 glass px-4 py-2 rounded-full text-xs text-blue-300 mb-8 border border-blue-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(99,179,237,0.8)]" />
            Powered by NLP + Machine Learning
          </div>

          <h1 className="text-5xl font-bold text-white leading-tight max-w-3xl mx-auto">
            AI Assistant for{' '}
            <span className="gradient-text text-glow">Smarter Government</span>
            {' '}Services
          </h1>

          <p className="text-slate-400 text-lg mt-6 max-w-xl mx-auto leading-relaxed">
            Resolve queries instantly, discover eligible schemes, and manage documents — all through one intelligent platform built for every citizen.
          </p>

          <div className="flex items-center justify-center gap-4 mt-10">
            <button onClick={onEnter}
              className="btn-primary text-white px-7 py-3 rounded-xl font-medium flex items-center gap-2 cursor-pointer text-sm">
              Start Chat
              <ArrowRight size={16} />
            </button>
            <button onClick={onEnter}
              className="glass text-slate-300 px-7 py-3 rounded-xl font-medium text-sm hover:text-white hover:border-white/20 transition-all cursor-pointer">
              Explore Services
            </button>
          </div>

          <div className="flex items-center justify-center gap-6 mt-8 text-xs text-slate-600">
            <span>✓ Free for all citizens</span>
            <span>✓ No registration required</span>
            <span>✓ 500+ schemes covered</span>
          </div>
        </div>

        {/* Chat Preview */}
        <div className="relative z-10 mt-16 w-full max-w-lg">
          <div className="glass rounded-3xl p-1 glow-blue">
            <div className="bg-[#0D1117] rounded-2xl overflow-hidden">
              {/* Chat header */}
              <div className="flex items-center gap-3 px-5 py-4 border-b border-white/5">
                <div className="w-8 h-8 btn-primary rounded-xl flex items-center justify-center">
                  <Zap size={14} className="text-white" />
                </div>
                <div className="text-left">
                  <p className="text-white text-xs font-medium">CivicAI Assistant</p>
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="text-emerald-400 text-xs">Online</span>
                  </div>
                </div>
              </div>
              {/* Messages */}
              <div className="p-4 space-y-3">
                {chatPreview.map((m, i) => (
                  <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed
                      ${m.role === 'user' ? 'chat-user text-white rounded-tr-sm' : 'chat-ai text-slate-300 rounded-tl-sm'}`}>
                      {m.text}
                    </div>
                  </div>
                ))}
                <div className="flex justify-start">
                  <div className="chat-ai px-4 py-2.5 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                    <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-8 py-16 max-w-5xl mx-auto">
        <p className="text-center text-xs text-slate-600 uppercase tracking-widest mb-10">Everything you need</p>
        <div className="grid grid-cols-2 gap-4">
          {features.map(f => {
            const Icon = f.icon
            return (
              <div key={f.title} className="glass rounded-2xl p-6 card-hover">
                <div className={`w-10 h-10 ${f.bg} rounded-xl flex items-center justify-center mb-4`}>
                  <Icon size={18} className={f.color} />
                </div>
                <h3 className="text-white font-medium text-sm">{f.title}</h3>
                <p className="text-slate-500 text-xs mt-2 leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 btn-primary rounded-md flex items-center justify-center">
            <Zap size={11} className="text-white" />
          </div>
          <span className="text-slate-500 text-xs">CivicAI · Government Services Platform</span>
        </div>
        <p className="text-slate-600 text-xs">Built for citizens of India · 2026</p>
      </footer>
    </div>
  )
}
