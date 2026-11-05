import { useEffect, useState } from 'react'
import {
  MessageSquare, FileText, Star, TrendingUp,
  ArrowUpRight, Zap, Clock, CheckCircle, Sparkles,
  GraduationCap, IndianRupee, Heart, Home, ChevronRight,
  Activity
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const QUICK_SCHEMES = [
  { name: 'PM Mudra Yojana',          category: 'employment', benefit: 'Loan up to ₹10 lakh',        icon: IndianRupee, color: 'text-amber-400',   bg: 'bg-amber-500/10' },
  { name: 'National Scholarship (NSP)',category: 'education',  benefit: 'Up to ₹50,000/year',         icon: GraduationCap, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  { name: 'Ayushman Bharat (PMJAY)',   category: 'health',     benefit: '₹5 lakh health cover/year',  icon: Heart,       color: 'text-rose-400',    bg: 'bg-rose-500/10' },
  { name: 'PM Awas Yojana',           category: 'housing',    benefit: 'Up to ₹2.5 lakh subsidy',    icon: Home,        color: 'text-blue-400',    bg: 'bg-blue-500/10' },
]

export default function Dashboard({ user }) {
  const { tr } = useLang()
  const [stats, setStats]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [animDone, setAnimDone] = useState(false)

  useEffect(() => {
    const uid = user?.user_id || 'default_user'
    fetch(`/api/dashboard/stats?user_id=${uid}`)
      .then(r => r.json())
      .then(data => { setStats(data); setLoading(false); setTimeout(() => setAnimDone(true), 600) })
      .catch(() => {
        setStats({ queries_solved: 0, docs_stored: 0, docs_verified: 0, schemes_matched: 0, eligibility_checks: 0, weekly_activity: [0,0,0,0,0,0,0] })
        setLoading(false)
        setTimeout(() => setAnimDone(true), 600)
      })
  }, [])

  const statCards = stats ? [
    { label: tr('dash_queries'),     value: stats.queries_solved,     sub: 'Total chat queries',                          icon: MessageSquare, color: 'text-blue-400',    bg: 'bg-blue-500/10'   },
    { label: tr('dash_docs'),        value: stats.docs_stored,        sub: `${stats.docs_verified} verified`,             icon: FileText,      color: 'text-purple-400',  bg: 'bg-purple-500/10' },
    { label: tr('dash_schemes'),     value: stats.schemes_matched,    sub: 'From last check',                             icon: Star,          color: 'text-amber-400',   bg: 'bg-amber-500/10'  },
    { label: tr('dash_elig_checks'), value: stats.eligibility_checks, sub: 'Total checks',                                icon: TrendingUp,    color: 'text-emerald-400', bg: 'bg-emerald-500/10'},
  ] : []

  const maxW = stats ? Math.max(...stats.weekly_activity, 1) : 1
  const today = new Date().getDay()

  return (
    <div className="p-4 sm:p-6 space-y-5">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3 stagger-1">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-white leading-tight">
            {tr('dash_welcome')}, <span className="gradient-text">{user?.name?.split(' ')[0] || 'Citizen'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{tr('dash_ready')}</p>
        </div>
        <div className="flex items-center gap-2 bg-white/5 border border-white/8 px-3 py-1.5 rounded-xl flex-shrink-0">
          <Zap size={13} className="text-amber-400 glow-pulse" />
          <span className="text-xs text-slate-300">AI Active</span>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1,2,3,4].map(i => <div key={i} className="glass rounded-2xl p-4 h-28 shimmer" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {statCards.map((s, i) => {
            const Icon = s.icon
            return (
              <div key={s.label} className={`glass rounded-2xl p-4 card-hover scheme-card stagger-${i+1}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center`}>
                    <Icon size={16} className={s.color} />
                  </div>
                  <ArrowUpRight size={13} className="text-slate-600" />
                </div>
                <p className={`text-2xl sm:text-3xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-white text-xs sm:text-sm font-medium mt-1 leading-tight">{s.label}</p>
                <p className="text-slate-500 text-[10px] mt-0.5">{s.sub}</p>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Activity Chart ── */}
      {stats && (
        <div className="glass rounded-2xl p-4 sm:p-5 stagger-3">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-white text-sm font-medium flex items-center gap-2">
                <Activity size={14} className="text-blue-400" /> Query Activity
              </h3>
              <p className="text-slate-500 text-xs mt-0.5">This week</p>
            </div>
            <span className="text-xs text-emerald-400 bg-white/5 border border-white/8 px-3 py-1 rounded-full">
              {stats.queries_solved} total
            </span>
          </div>
          <div className="flex items-end gap-1.5 h-20">
            {stats.weekly_activity.map((val, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-lg"
                  style={{
                    height: `${Math.max((val / maxW) * 100, 6)}%`,
                    background: i === today
                      ? 'linear-gradient(180deg,#63B3ED,#9F7AEA)'
                      : 'rgba(99,179,237,0.15)',
                    transition: animDone ? 'none' : `height 0.8s cubic-bezier(0.4,0,0.2,1) ${i * 0.06}s`,
                  }}
                />
                <span className={`text-[9px] sm:text-[10px] ${i === today ? 'text-blue-400 font-medium' : 'text-slate-600'}`}>
                  {days[i]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Quick Schemes ── */}
      <div className="stagger-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white text-sm font-medium flex items-center gap-2">
            <Sparkles size={13} className="text-purple-400" /> Popular Schemes
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {QUICK_SCHEMES.map((s, i) => {
            const Icon = s.icon
            return (
              <div key={i} className={`glass rounded-2xl p-3 card-hover scheme-card cursor-pointer stagger-${i+1}`}>
                <div className={`w-8 h-8 ${s.bg} rounded-xl flex items-center justify-center mb-2`}>
                  <Icon size={14} className={s.color} />
                </div>
                <p className="text-white text-xs font-medium leading-tight">{s.name}</p>
                <p className={`text-[10px] mt-1 ${s.color}`}>{s.benefit}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Get-started (empty state) ── */}
      {stats && stats.queries_solved === 0 && (
        <div className="glass rounded-2xl p-4 sm:p-5 border border-blue-500/20 stagger-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
              <Zap size={18} className="text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-white text-sm font-medium">Get started with CivicAI</p>
              <p className="text-slate-500 text-xs mt-0.5">Try Chat or Eligibility Checker to see your stats</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { icon: MessageSquare, text: 'Ask a question', color: 'text-blue-400' },
              { icon: CheckCircle,   text: 'Check eligibility', color: 'text-emerald-400' },
              { icon: FileText,      text: 'Upload a document', color: 'text-purple-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className={`bg-white/3 rounded-xl p-3 text-center stagger-${i+1}`}>
                  <Icon size={18} className={`${item.color} mx-auto mb-2`} />
                  <p className="text-[10px] sm:text-xs text-slate-400 leading-tight">{item.text}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Recent Activity ── */}
      {stats && stats.queries_solved > 0 && (
        <div className="glass rounded-2xl p-4 sm:p-5 stagger-5">
          <h3 className="text-white text-sm font-medium mb-4 flex items-center gap-2">
            <Clock size={13} className="text-slate-500" /> Recent Activity
          </h3>
          <div className="space-y-3">
            {[
              { icon: MessageSquare, text: `${stats.queries_solved} chat queries sent`,           time: 'Total',      color: 'text-blue-400'    },
              { icon: FileText,      text: `${stats.docs_stored} documents stored`,               time: 'Total',      color: 'text-purple-400'  },
              { icon: CheckCircle,   text: `${stats.eligibility_checks} eligibility checks done`, time: 'Total',      color: 'text-emerald-400' },
              { icon: Clock,         text: `${stats.schemes_matched} schemes matched last check`, time: 'Last check', color: 'text-amber-400'   },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-7 h-7 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon size={12} className={item.color} />
                  </div>
                  <p className="text-slate-300 text-xs flex-1">{item.text}</p>
                  <span className="text-slate-600 text-xs">{item.time}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
