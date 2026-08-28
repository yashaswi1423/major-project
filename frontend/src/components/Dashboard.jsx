import { useEffect, useState } from 'react'
import {
  MessageSquare, FileText, Star, TrendingUp,
  ArrowUpRight, Zap, Clock, CheckCircle
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Dashboard({ user }) {
  const { tr } = useLang()
  const [stats, setStats]   = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const uid = user?.user_id || 'default_user'
    fetch(`/api/dashboard/stats?user_id=${uid}`)
      .then(r => r.json())
      .then(data => { setStats(data); setLoading(false) })
      .catch(() => {
        setStats({
          queries_solved: 0, docs_stored: 0, docs_verified: 0,
          schemes_matched: 0, eligibility_checks: 0,
          weekly_activity: [0, 0, 0, 0, 0, 0, 0],
        })
        setLoading(false)
      })
  }, [])

  const statCards = stats ? [
    { label: tr('dash_queries'),     value: stats.queries_solved,     change: 'Total chat queries',                     icon: MessageSquare, color: 'text-blue-400',    bg: 'bg-blue-500/10'    },
    { label: tr('dash_docs'),        value: stats.docs_stored,        change: `${stats.docs_verified} ${tr('dash_verified')}`, icon: FileText, color: 'text-purple-400',  bg: 'bg-purple-500/10'  },
    { label: tr('dash_schemes'),     value: stats.schemes_matched,    change: 'From last check',                         icon: Star,          color: 'text-amber-400',   bg: 'bg-amber-500/10'   },
    { label: tr('dash_elig_checks'), value: stats.eligibility_checks, change: 'Total checks done',                       icon: TrendingUp,    color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  ] : []

  const maxWeekly = stats ? Math.max(...stats.weekly_activity, 1) : 1

  return (
    <div className="p-4 sm:p-6 space-y-5">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-white leading-tight">
            {tr('dash_welcome')}, {user?.name?.split(' ')[0] || 'Citizen'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{tr('dash_ready')}</p>
        </div>
        <div className="flex items-center gap-2 bg-white/5 border border-white/8 px-3 py-1.5 rounded-xl flex-shrink-0">
          <Zap size={13} className="text-amber-400" />
          <span className="text-xs text-slate-300">AI Active</span>
        </div>
      </div>

      {/* ── Stats Grid ── */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1,2,3,4].map(i => (
            <div key={i} className="glass rounded-2xl p-4 h-28 shimmer" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {statCards.map(s => {
            const Icon = s.icon
            return (
              <div key={s.label} className="glass rounded-2xl p-4 card-hover">
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-9 h-9 ${s.bg} rounded-xl flex items-center justify-center`}>
                    <Icon size={16} className={s.color} />
                  </div>
                  <ArrowUpRight size={13} className="text-slate-600" />
                </div>
                <p className={`text-2xl sm:text-3xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-white text-xs sm:text-sm font-medium mt-1 leading-tight">{s.label}</p>
                <p className="text-slate-500 text-[10px] sm:text-xs mt-0.5 leading-tight">{s.change}</p>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Weekly Chart ── */}
      {stats && (
        <div className="glass rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-white text-sm font-medium">Query Activity</h3>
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
                  className="w-full rounded-t-lg transition-all duration-500"
                  style={{
                    height: `${Math.max((val / maxWeekly) * 100, 6)}%`,
                    background: i === new Date().getDay()
                      ? 'linear-gradient(180deg,#63B3ED,#9F7AEA)'
                      : 'rgba(99,179,237,0.2)'
                  }}
                />
                <span className="text-[9px] sm:text-[10px] text-slate-600">{days[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Get-started card (no activity yet) ── */}
      {stats && stats.queries_solved === 0 && (
        <div className="glass rounded-2xl p-4 sm:p-5 border border-blue-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
              <Zap size={18} className="text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-white text-sm font-medium">Get started with CivicAI</p>
              <p className="text-slate-500 text-xs mt-0.5">Try Chat or Eligibility Checker to see your stats here</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { icon: MessageSquare, text: 'Ask a question in Chat',       color: 'text-blue-400' },
              { icon: CheckCircle,   text: 'Check scheme eligibility',     color: 'text-emerald-400' },
              { icon: FileText,      text: 'Upload a document',            color: 'text-purple-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="bg-white/3 rounded-xl p-3 text-center">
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
        <div className="glass rounded-2xl p-4 sm:p-5">
          <h3 className="text-white text-sm font-medium mb-4">Recent Activity</h3>
          <div className="space-y-3">
            {[
              { icon: MessageSquare, text: `${stats.queries_solved} chat queries sent`,          time: 'Total',      color: 'text-blue-400' },
              { icon: FileText,      text: `${stats.docs_stored} documents stored`,              time: 'Total',      color: 'text-purple-400' },
              { icon: CheckCircle,   text: `${stats.eligibility_checks} eligibility checks done`,time: 'Total',      color: 'text-emerald-400' },
              { icon: Clock,         text: `${stats.schemes_matched} schemes matched last check`,time: 'Last check', color: 'text-amber-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-7 h-7 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon size={12} className={item.color} />
                  </div>
                  <p className="text-slate-300 text-xs flex-1 min-w-0">{item.text}</p>
                  <span className="text-slate-600 text-xs flex-shrink-0">{item.time}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
