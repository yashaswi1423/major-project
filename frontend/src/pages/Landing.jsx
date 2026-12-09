import { ArrowRight, MessageSquare, FileText, CheckSquare, Lock } from 'lucide-react'
import LanguageDropdown from '../components/LanguageDropdown'

const chatPreview = [
  { role: 'user', text: "I'm 19, family income ₹4 lakh. Which scholarships can I get?" },
  { role: 'ai',   text: 'You match 16 schemes, 8 of them for education. Top pick: PM-USP Central Sector Scholarship — ₹12,000–20,000 per year if you were in the top 20% of Class 12. You also qualify for a collateral-free PM-Vidyalaxmi education loan. Want the document checklist?' },
  { role: 'user', text: 'Yes, what documents do I need?' },
]

const features = [
  {
    icon: MessageSquare,
    title: 'Scheme Queries in Plain Language',
    desc:  'Ask questions about government schemes in English, Hindi, Telugu, or Kannada. Get accurate, sourced answers without navigating government portals.',
    accent: 'text-blue-400',
    bg:     'bg-blue-500/10',
  },
  {
    icon: CheckSquare,
    title: 'Eligibility Check',
    desc:  'Enter your age, income, category, and state. The system checks your profile against all 23 loaded schemes and shows your match percentage.',
    accent: 'text-emerald-400',
    bg:     'bg-emerald-500/10',
  },
  {
    icon: FileText,
    title: 'Document Vault',
    desc:  'Upload Aadhaar, income certificates, and other documents once. The AI references them when answering eligibility and application questions.',
    accent: 'text-amber-400',
    bg:     'bg-amber-500/10',
  },
  {
    icon: Lock,
    title: 'Account and Data Security',
    desc:  'Passwords are hashed with PBKDF2-SHA256. Documents are stored server-side and never shared with third parties. See our Privacy Policy for details.',
    accent: 'text-slate-400',
    bg:     'bg-slate-500/10',
  },
]

export default function Landing({ onEnter, onExplore, onPrivacy, onTerms }) {
  return (
    <div className="min-h-screen bg-[#0B0F14] grid-bg overflow-x-hidden">

      {/* ── Nav ── */}
      <nav className="flex items-center justify-between px-6 sm:px-10 py-4 border-b border-white/5 sticky top-0 z-50 bg-[#0B0F14]/90 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center flex-shrink-0">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/>
              <circle cx="7" cy="7" r="2" fill="white"/>
            </svg>
          </div>
          <span className="font-semibold text-white text-sm tracking-tight">CivicAI</span>
        </div>
        <div className="flex items-center gap-3">
          <LanguageDropdown />
          <button
            onClick={onEnter}
            className="btn-primary text-white text-sm px-4 py-2 rounded font-medium cursor-pointer"
          >
            Open App
          </button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="max-w-4xl mx-auto px-6 sm:px-10 pt-20 pb-16">
        <div className="max-w-2xl">
          <p className="text-blue-400 text-xs font-medium uppercase tracking-widest mb-4">
            Government Scheme Assistant
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white leading-snug">
            Find the government schemes you are eligible for
          </h1>
          <p className="text-slate-400 text-base mt-5 leading-relaxed max-w-xl">
            CivicAI is a citizen-facing tool that answers queries about central government schemes,
            checks your eligibility across 23 central schemes, and generates personalised application guides.
            It works in English, Hindi, Telugu, and Kannada.
          </p>
          <div className="flex items-center gap-3 mt-8">
            <button
              onClick={onEnter}
              className="btn-primary text-white px-5 py-2.5 rounded font-medium flex items-center gap-2 cursor-pointer text-sm"
            >
              Get Started
              <ArrowRight size={15} />
            </button>
            <button
              onClick={onExplore || onEnter}
              className="text-slate-400 px-5 py-2.5 rounded font-medium text-sm border border-white/10 hover:border-white/20 hover:text-slate-200 transition-colors cursor-pointer"
            >
              View Schemes
            </button>
          </div>
          <p className="text-slate-600 text-xs mt-5">
            No cost to use. Available to any Indian citizen. Data governed by our{' '}
            <button onClick={onPrivacy} className="text-blue-400 hover:underline cursor-pointer">Privacy Policy</button>.
          </p>
        </div>
      </section>

      {/* ── Chat preview ── */}
      <section className="max-w-4xl mx-auto px-6 sm:px-10 pb-16">
        <div className="border border-white/8 rounded-lg overflow-hidden max-w-lg">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-[#0D1117]">
            <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center flex-shrink-0">
              <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/>
                <circle cx="7" cy="7" r="2" fill="white"/>
              </svg>
            </div>
            <div>
              <p className="text-white text-xs font-medium leading-none">CivicAI Assistant</p>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-emerald-400 text-[10px]">Online</span>
              </div>
            </div>
          </div>
          <div className="p-4 space-y-3 bg-[#0B0F14]">
            {chatPreview.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] px-3.5 py-2.5 rounded text-xs leading-relaxed
                  ${m.role === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'chat-ai text-slate-300'}`}>
                  {m.text}
                </div>
              </div>
            ))}
            <div className="flex justify-start">
              <div className="chat-ai px-4 py-2.5 rounded flex items-center gap-1.5">
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="max-w-4xl mx-auto px-6 sm:px-10 pb-20">
        <h2 className="text-white font-semibold text-base mb-6">What it does</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {features.map(f => {
            const Icon = f.icon
            return (
              <div key={f.title} className="border border-white/8 rounded-lg p-5 card-hover bg-white/[0.02]">
                <div className={`w-8 h-8 ${f.bg} rounded flex items-center justify-center mb-3`}>
                  <Icon size={16} className={f.accent} />
                </div>
                <h3 className="text-white font-medium text-sm mb-1.5">{f.title}</h3>
                <p className="text-slate-500 text-xs leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* ── Schemes covered ── */}
      <section className="max-w-4xl mx-auto px-6 sm:px-10 pb-20">
        <h2 className="text-white font-semibold text-base mb-4">Schemes covered</h2>
        <p className="text-slate-500 text-xs mb-5 leading-relaxed max-w-lg">
          The application currently includes 23 central government schemes for students and young
          people, across education, employment and finance.
          All scheme details — eligibility criteria, required documents, and portal links — are sourced
          from official government sources and verified at the time of inclusion.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            ['Education & skills', 15], ['Employment & business', 3], ['Finance, insurance & pension', 5],
          ].map(([cat, count]) => (
            <div key={cat} className="border border-white/8 rounded px-3 py-2.5 bg-white/[0.02]">
              <p className="text-white text-xs font-medium">{cat}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{count} scheme{count > 1 ? 's' : ''}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/5 px-6 sm:px-10 py-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-blue-600 flex items-center justify-center flex-shrink-0">
              <svg width="9" height="9" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/>
                <circle cx="7" cy="7" r="2" fill="white"/>
              </svg>
            </div>
            <span className="text-slate-500 text-xs">CivicAI — Government Scheme Assistant</span>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-600">
            <button onClick={onPrivacy} className="hover:text-slate-400 transition-colors cursor-pointer">
              Privacy Policy
            </button>
            <button onClick={onTerms} className="hover:text-slate-400 transition-colors cursor-pointer">
              Terms of Service
            </button>
            <span>Built for citizens of India, 2026</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
