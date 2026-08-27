import { useEffect, useState } from 'react'
import { MessageSquare, FileText, Star, TrendingUp, ArrowUpRight, Zap, Clock, CheckCircle } from 'lucide-react'

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/dashboard/stats?user_id=default_user')
      .then(r => r.json())
      .then(data => { setStats(data); setLoading(false) })
      .catch(() => {
        // Fallback data if backend not running
        setStats({
          queries_solved: 0,
          docs_stored: 0,
          docs_verified: 0,
          schemes_matched: 0,
          eligibility_checks: 0,
          weekly_activity: [0, 0, 0, 0, 0, 0, 0],
        })
        setLoading(false)
      })
  }, [])

  const statCards = stats ? [
    { label: 'Queries Solved',   value: stats.queries_solved,   change: 'Total chat queries',    icon: MessageSquare, color: 'text-blue-400',   bg: 'bg-blue-500/10' },
    { label: 'Documents Stored', value: stats.docs_stored,      change: `${stats.docs_verified} verified`, icon: FileText, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Schemes Matched',  value: stats.schemes_matched,  change: 'From last check',       icon: Star,          color: 'text-amber-400',  bg: 'bg-amber-500/10' },
    { label: 'Eligibility Checks', value: stats.eligibility_checks, change: 'Total checks done', icon: TrendingUp,    color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  ] : []

  const maxWeekly = stats ? Math.max(...stats.weekly_activity, 1) : 1

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">Good morning, Rahul</h1>
          <p className="text-sm text-slate-500 mt-0.5">Here's your service overview for today</p>
        </div>
        <div className="flex items-center gap-2 glass px-4 py-2 rounded-xl">
          <Zap size={14} className="text-amber-400" />
          <span className="text-xs text-slate-300">AI Active</span>
        </div>
      </div>

      {/* Stats Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4">
          {[1,2,3,4].map(i => (
            <div key={i} className="glass rounded-2xl p-5 h-32 shimmer" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {statCards.map(s => {
            const Icon = s.icon
            return (
              <div key={s.label} className="glass rounded-2xl p-5 card-hover">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center`}>
                    <Icon size={18} className={s.color} />
                  </div>
                  <ArrowUpRight size={14} className="text-slate-600" />
                </div>
                <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-white text-sm font-medium mt-1">{s.label}</p>
                <p className="text-slate-500 text-xs mt-0.5">{s.change}</p>
              </div>
            )
          })}
        </div>
      )}

      {/* Weekly Chart */}
      {stats && (
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-white text-sm font-medium">Query Activity</h3>
              <p className="text-slate-500 text-xs mt-0.5">This week</p>
            </div>
            <span className="text-xs text-emerald-400 glass px-3 py-1 rounded-full">
              {stats.queries_solved} total queries
            </span>
          </div>
          <div className="flex items-end gap-2 h-24">
            {stats.weekly_activity.map((val, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full rounded-t-lg transition-all duration-500"
                  style={{
                    height: `${Math.max((val / maxWeekly) * 100, 4)}%`,
                    background: i === new Date().getDay()
                      ? 'linear-gradient(180deg,#63B3ED,#9F7AEA)'
                      : 'rgba(99,179,237,0.2)'
                  }} />
                <span className="text-xs text-slate-600">{days[i]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info card when no activity */}
      {stats && stats.queries_solved === 0 && (
        <div className="glass rounded-2xl p-5 border border-blue-500/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center">
              <Zap size={18} className="text-blue-400" />
            </div>
            <div>
              <p className="text-white text-sm font-medium">Get started with CivicAI</p>
              <p className="text-slate-500 text-xs mt-0.5">Try the Chat or Eligibility Checker to see your stats here</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[
              { icon: MessageSquare, text: 'Ask a question in Chat', color: 'text-blue-400' },
              { icon: CheckCircle,   text: 'Check scheme eligibility', color: 'text-emerald-400' },
              { icon: FileText,      text: 'Upload a document', color: 'text-purple-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="bg-white/3 rounded-xl p-3 text-center">
                  <Icon size={20} className={`${item.color} mx-auto mb-2`} />
                  <p className="text-xs text-slate-400">{item.text}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Recent activity placeholder */}
      {stats && stats.queries_solved > 0 && (
        <div className="glass rounded-2xl p-5">
          <h3 className="text-white text-sm font-medium mb-4">Recent Activity</h3>
          <div className="space-y-3">
            {[
              { icon: MessageSquare, text: `${stats.queries_solved} chat queries sent`, time: 'Total', color: 'text-blue-400' },
              { icon: FileText,      text: `${stats.docs_stored} documents stored`, time: 'Total', color: 'text-purple-400' },
              { icon: CheckCircle,   text: `${stats.eligibility_checks} eligibility checks done`, time: 'Total', color: 'text-emerald-400' },
              { icon: Clock,         text: `${stats.schemes_matched} schemes matched last check`, time: 'Last check', color: 'text-amber-400' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  <div className="w-7 h-7 bg-white/5 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon size={13} className={item.color} />
                  </div>
                  <p className="text-slate-300 text-xs flex-1">{item.text}</p>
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
