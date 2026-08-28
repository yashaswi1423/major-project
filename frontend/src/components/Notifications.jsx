import { useState, useEffect } from 'react'
import { Bell, BellDot, X, CheckCheck, Clock, Bookmark, Sparkles, Info } from 'lucide-react'

const TYPE_CONFIG = {
  deadline: { icon: Clock,     color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/20' },
  tip:      { icon: Sparkles,  color: 'text-purple-400',  bg: 'bg-purple-500/10',  border: 'border-purple-500/20' },
  scheme:   { icon: Bookmark,  color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-500/20' },
  info:     { icon: Info,      color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
}

export default function Notifications({ user }) {
  const [notifs, setNotifs]   = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen]       = useState(false)

  const uid = user?.user_id || 'default_user'

  const unreadCount = notifs.filter(n => !n.read).length

  const fetchNotifs = async () => {
    try {
      const res  = await fetch(`/api/notifications?user_id=${uid}`)
      const data = await res.json()
      if (Array.isArray(data)) setNotifs(data)
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { fetchNotifs() }, [])

  const markRead = async (id) => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    try { await fetch(`/api/notifications/${id}/read`, { method: 'PUT' }) } catch { /* ignore */ }
  }

  const markAllRead = async () => {
    setNotifs(prev => prev.map(n => ({ ...n, read: true })))
    try { await fetch(`/api/notifications/read-all?user_id=${uid}`, { method: 'PUT' }) } catch { /* ignore */ }
  }

  return (
    <div className="relative">
      {/* Bell button */}
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 rounded-xl glass hover:border-blue-400/30 transition-all cursor-pointer"
        title="Notifications">
        {unreadCount > 0 ? (
          <>
            <BellDot size={18} className="text-blue-300" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </>
        ) : (
          <Bell size={18} className="text-slate-400" />
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          <div className="absolute right-0 top-12 w-80 z-50 glass rounded-2xl border border-white/10 shadow-2xl fade-in-up overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
              <div className="flex items-center gap-2">
                <Bell size={14} className="text-blue-400" />
                <span className="text-sm font-semibold text-white">Notifications</span>
                {unreadCount > 0 && (
                  <span className="text-xs bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded-full">{unreadCount} new</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    title="Mark all as read"
                    className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1 cursor-pointer transition-colors">
                    <CheckCheck size={13} /> All read
                  </button>
                )}
                <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-white cursor-pointer">
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Notification list */}
            <div className="max-h-80 overflow-y-auto">
              {loading && (
                <div className="px-4 py-8 text-center text-slate-500 text-sm">
                  <span className="w-5 h-5 border border-white/20 border-t-white rounded-full animate-spin inline-block" />
                </div>
              )}
              {!loading && notifs.length === 0 && (
                <div className="px-4 py-8 text-center text-slate-500 text-sm">
                  <Bell size={28} className="text-slate-700 mx-auto mb-2" />
                  No notifications yet
                </div>
              )}
              {!loading && notifs.map(n => {
                const type   = TYPE_CONFIG[n.type] || TYPE_CONFIG.info
                const TypeIcon = type.icon
                return (
                  <div
                    key={n.id}
                    onClick={() => markRead(n.id)}
                    className={`flex items-start gap-3 px-4 py-3 border-b border-white/5 last:border-0 cursor-pointer transition-all
                      ${!n.read ? 'bg-blue-500/5 hover:bg-blue-500/10' : 'hover:bg-white/3'}`}>
                    <div className={`w-8 h-8 rounded-xl ${type.bg} border ${type.border} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                      <TypeIcon size={14} className={type.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm text-white font-medium truncate">{n.title}</p>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{n.message}</p>
                      <p className="text-xs text-slate-600 mt-1">
                        {n.created_at ? n.created_at.slice(0, 10) : ''}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
