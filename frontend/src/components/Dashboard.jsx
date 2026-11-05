import { useEffect, useState } from 'react'
import {
  MessageSquare, FileText, TrendingUp, ArrowUpRight,
  Zap, Clock, CheckCircle, GraduationCap, IndianRupee,
  Heart, Home, Activity, BookOpen
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// No purple, no fake Star metrics — real scheme data only
const QUICK_SCHEMES = [
  { name: 'PM Mudra Yojana',          benefit: 'Collateral-free loan up to ₹10 lakh', icon: IndianRupee,  color: 'text-amber-400',   bg: 'bg-amber-500/10'   },
  { name: 'National Scholarship (NSP)',benefit: 'Up to ₹50,000/year for students',     icon: GraduationCap,color: 'text-blue-400',    bg: 'bg-blue-500/10'    },
  { name: 'Ayushman Bharat (PMJAY)',   benefit: '₹5 lakh health cover per family/year',icon: Heart,        color: 'text-rose-400',    bg: 'bg-rose-500/10'    },
  { name: 'PM Awas Yojana (Urban)',    benefit: 'Interest subsidy up to ₹2.5 lakh',    icon: Home,         color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
]

export default function Dashboard({ user }) {
  const { tr } = useLang()
  const [stats,    setStats]    = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [animDone, setAnimDone] = useState(false)

  useEffect(() => {
    const uid = user?.user_id || 'default_user'
    fetch(`/api/dashboard/stats?user_id=${uid}`)
      .then(r => r.json())
      .then(data => {
        setStats(data)
        setLoading(false)
        setTimeout(() => setAnimDone(true), 800)
      })
      .catch(() => {
        setStats({ queries_solved: 0, docs_stored: 0, docs_verified: 0, schemes_matched: 0, eligibility_checks: 0, weekly_activity: [0,0,0,0,0,0,0] })
        setLoading(false)
        setTimeout(() => setAnimDone(true), 800)
      })
  }, [])

  const statCards = stats ? [
    { label: tr('dash_queries'),     value: stats.queries_solved,     sub: 'Total queries sent to AI',        icon: MessageSquare, color: 'text-blue-400',    bg: 'bg-blue-500/10'    },
    { label: tr('dash_docs'),        value: stats.docs_stored,        sub: `${stats.docs_verified} verified by admin`, icon: FileText, color: 'text-slate-300', bg: 'bg-slate-500/10' },
    { label: tr('dash_schemes'),     value: stats.schemes_matched,    sub: 'From most recent check',          icon: BookOpen,      color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: tr('dash_elig_checks'), value: stats.eligibility_checks, sub: 'Total eligibility checks run',    icon: TrendingUp,    color: 'text-amber-400',   bg: 'bg-amber-500/10'   },
  ] : []

  const maxW  = stats ? Math.max(...stats.weekly_activity, 1) : 1
  const today = new Date().getDay()

  return (
    <div className="p-4 sm:p-6 space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-3 stagger-1">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-white leading-tight">
            {tr('dash_welcome')}, {user?.name?.split(' ')[0] || 'Citizen'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{tr('dash_ready')}</p>
        </div>
        <div className="flex items-center gap-2 bg-white/5 border border-white/8 px-3 py-1.5 rounded flex-shrink-0">
          <Zap size={13} className="text-blue-400" />
          <span className="text-xs text-slate-300">AI Active</span>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1,2,3,4].map(i => <div key={i} className="border border-white/8 rounded-lg p-4 h-28 shimmer bg-white/[0.02]" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {statCards.map((s, i) => {
            const Icon = s.icon
            return (
              <div key={s.label} className={`border border-white/8 rounded-lg p-4 card-hover scheme-card bg-white/[0.02] stagger-${i + 1}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-8 h-8 ${s.bg} rounded flex items-center justify-center`}>
                    <Icon size={15} className={s.color} />
                  </div>
                  <ArrowUpRight size={13} className="text-slate-700" />
                </div>
                <p className={`text-2xl sm:text-3xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-white text-xs sm:text-sm font-medium mt-1 leading-tight">{s.label}</p>
                <p className="text-slate-600 text-[10px] mt-0.5">{s.sub}</p>
              </div>
            )
          })}
        </div>
      )}

      {/* Activity chart */}
      {stats && (
        <div className="border border-white/8 rounded-lg p-4 sm:p-5 bg-white/[0.02] stagger-3">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-white text-sm font-medium flex items-center gap-2">
                <Activity size={13} className="text-blue-400" />
                Query Activity
              </h3>
              <p className="text-slate-500 text-xs mt-0.5">This week</p>
            </div>
            <span className="text-xs text-slate-400 bg-white/5 border border-white/8 px-2.5 py-1 rounded">
              {stats.queries_solved} total
            </span>
          </div>
          <div className="flex items-end gap-1.5 h-20">
            {stats.weekly_activity.map((val, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-t"
                  style={{
                    height: `${Math.max((val / maxW) * 100, 5)}%`,
                    background: i === today ? '#2563EB' : 'rgba(59,130,246,0.18)',
                    transition: animDone ? 'none' : `height 0.7s cubic-bezier(0.4,0,0.2,1) ${i * 0.06}s`,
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

      {/* Schemes reference */}
      <div className="stagger-4">
        <h3 className="text-white text-sm font-medium mb-3">Common Schemes</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {QUICK_SCHEMES.map((s, i) => {
            const Icon = s.icon
            return (
              <div key={i} className={`border border-white/8 rounded-lg p-3 card-hover scheme-card bg-white/[0.02] stagger-${i + 1}`}>
                <div className={`w-7 h-7 ${s.bg} rounded flex items-center justify-center mb-2`}>
                  <Icon size={13} className={s.color} />
                </div>
                <p className="text-white text-xs font-medium leading-tight">{s.name}</p>
                <p className="text-slate-500 text-[10px] mt-1 leading-tight">{s.benefit}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Empty state */}
      {stats && stats.queries_solved === 0 && (
        <div className="border border-white/8 rounded-lg p-4 sm:p-5 bg-white/[0.02] stagger-5">
          <p className="text-white text-sm font-medium">Get started</p>
          <p className="text-slate-500 text-xs mt-1 mb-4">Use Chat or Eligibility Checker to see your activity here.</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: MessageSquare, text: 'Ask a question',    color: 'text-blue-400' },
              { icon: CheckCircle,   text: 'Check eligibility', color: 'text-emerald-400' },
              { icon: FileText,      text: 'Upload a document', color: 'text-slate-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="bg-white/3 border border-white/6 rounded p-3 text-center">
                  <Icon size={16} className={`${item.color} mx-auto mb-1.5`} />
                  <p className="text-[10px] text-slate-400 leading-tight">{item.text}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Recent activity */}
      {stats && stats.queries_solved > 0 && (
        <div className="border border-white/8 rounded-lg p-4 sm:p-5 bg-white/[0.02] stagger-5">
          <h3 className="text-white text-sm font-medium mb-3 flex items-center gap-2">
            <Clock size={13} className="text-slate-500" /> Activity Summary
          </h3>
          <div className="space-y-2.5">
            {[
              { icon: MessageSquare, text: `${stats.queries_solved} chat queries sent`,           time: 'All time',   color: 'text-blue-400'    },
              { icon: FileText,      text: `${stats.docs_stored} documents stored`,               time: 'All time',   color: 'text-slate-400'   },
              { icon: CheckCircle,   text: `${stats.eligibility_checks} eligibility checks run`,  time: 'All time',   color: 'text-emerald-400' },
              { icon: BookOpen,      text: `${stats.schemes_matched} schemes matched last check`, time: 'Last check', color: 'text-amber-400'   },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-6 h-6 bg-white/5 rounded flex items-center justify-center flex-shrink-0">
                    <Icon size={11} className={item.color} />
                  </div>
                  <p className="text-slate-300 text-xs flex-1">{item.text}</p>
                  <span className="text-slate-600 text-[10px] flex-shrink-0">{item.time}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
