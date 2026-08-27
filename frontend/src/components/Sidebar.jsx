import { LayoutDashboard, MessageSquare, FolderOpen, CheckCircle, Settings, LogOut, Zap, User } from "lucide-react"

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", id: "dashboard" },
  { icon: MessageSquare, label: "Chat", id: "chat" },
  { icon: FolderOpen, label: "Documents", id: "documents" },
  { icon: CheckCircle, label: "Eligibility", id: "eligibility" },
  { icon: User, label: "Profile", id: "profile" },
]

const AVATAR_COLORS = [
  "from-blue-500 to-purple-600",
  "from-emerald-500 to-teal-600",
  "from-orange-500 to-red-600",
  "from-pink-500 to-rose-600",
  "from-cyan-500 to-blue-600",
]

function getAvatarColor(name) {
  if (!name) return AVATAR_COLORS[0]
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]
}

function getInitials(name) {
  if (!name) return "?"
  const parts = name.trim().split(" ").filter(Boolean)
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function Sidebar({ active, setActive, user, onLogout }) {
  const initials = getInitials(user?.name)
  const avatarColor = getAvatarColor(user?.name)

  return (
    <aside className="w-64 h-screen flex flex-col glass border-r border-white/5 fixed left-0 top-0 z-40">
      <div className="p-6 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg btn-primary flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <span className="font-semibold text-white text-sm">CivicAI</span>
            <p className="text-xs text-slate-500">Gov Services Platform</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        <p className="text-xs text-slate-600 uppercase tracking-widest px-3 mb-3">Navigation</p>
        {navItems.map(({ icon: Icon, label, id }) => (
          <button key={id} onClick={() => setActive(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 cursor-pointer
              ${active === id ? "active-nav text-blue-300 font-medium" : "text-slate-400 hover:text-slate-200 hover:bg-white/5"}`}>
            <Icon size={17} />
            {label}
            {id === "chat" && <span className="ml-auto w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-white/5 space-y-1">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all cursor-pointer">
          <Settings size={17} /> Settings
        </button>
        <button onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-500 hover:text-red-400 hover:bg-red-500/5 transition-all cursor-pointer">
          <LogOut size={17} /> Sign Out
        </button>
        <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/10 flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${avatarColor} flex items-center justify-center flex-shrink-0`}>
            <span className="text-xs font-bold text-white">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white font-medium truncate">{user?.name || "Citizen"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email || ""}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
