import { LayoutDashboard, MessageSquare, FolderOpen, CheckCircle, Settings, LogOut, Zap, User, Bookmark, X } from "lucide-react"
import { useLang } from "../i18n/LanguageContext"
import LanguageDropdown from "./LanguageDropdown"
import Notifications from "./Notifications"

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

export default function Sidebar({ active, setActive, user, onLogout, open, onClose }) {
  const { tr } = useLang()
  const initials    = getInitials(user?.name)
  const avatarColor = getAvatarColor(user?.name)

  const navItems = [
    { icon: LayoutDashboard, label: tr('nav_dashboard'),  id: "dashboard" },
    { icon: MessageSquare,   label: tr('nav_chat'),        id: "chat" },
    { icon: FolderOpen,      label: tr('nav_documents'),   id: "documents" },
    { icon: CheckCircle,     label: tr('nav_eligibility'), id: "eligibility" },
    { icon: Bookmark,        label: "Saved Schemes",       id: "saved" },
    { icon: User,            label: tr('nav_profile'),     id: "profile" },
  ]

  return (
    <aside className={`
      w-72 md:w-64 h-screen flex flex-col
      bg-[#0D1117] border-r border-white/5
      fixed left-0 top-0 z-40
      transition-transform duration-300 ease-in-out
      ${open ? "translate-x-0 shadow-2xl shadow-black/60" : "-translate-x-full"}
      md:translate-x-0
    `}>
      {/* ── Brand row ── */}
      <div className="px-4 py-4 border-b border-white/5">
        {/* Row 1: logo + title */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg btn-primary flex items-center justify-center flex-shrink-0 glow-blue">
            <Zap size={15} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-white text-sm block leading-tight">CivicAI</span>
            <p className="text-[10px] text-slate-500 truncate leading-tight">{tr('nav_platform')}</p>
          </div>
        </div>

        {/* Row 2: controls — below the title so they never overlap */}
        <div className="flex items-center gap-1.5 mt-3">
          <Notifications user={user} />
          <LanguageDropdown />
          {/* Close — mobile only */}
          <button
            onClick={onClose}
            className="md:hidden w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer transition-colors ml-auto"
            aria-label="Close menu"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* ── Nav ── */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] text-slate-600 uppercase tracking-widest px-3 mb-2 mt-0.5">Navigation</p>
        {navItems.map(({ icon: Icon, label, id }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 cursor-pointer group
              ${active === id
                ? "active-nav text-blue-300 font-medium"
                : "text-slate-400 hover:text-slate-100 hover:bg-white/5"}`}
          >
            <Icon size={16} className="flex-shrink-0" />
            <span className="flex-1 text-left truncate">{label}</span>
            {id === "chat" && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] flex-shrink-0" />
            )}
            {id === "saved" && (
              <span className="text-[11px] text-amber-400/80 flex-shrink-0">★</span>
            )}
          </button>
        ))}
      </nav>

      {/* ── Bottom ── */}
      <div className="px-3 pb-3 pt-2 border-t border-white/5 space-y-0.5">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all cursor-pointer">
          <Settings size={16} className="flex-shrink-0" />
          <span className="truncate">{tr('nav_settings')}</span>
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-500 hover:text-red-400 hover:bg-red-500/5 transition-all cursor-pointer"
        >
          <LogOut size={16} className="flex-shrink-0" />
          <span className="truncate">{tr('nav_signout')}</span>
        </button>

        {/* User card */}
        <div className="mt-2 p-3 rounded-xl bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/10 flex items-center gap-3">
          <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${avatarColor} flex items-center justify-center flex-shrink-0`}>
            <span className="text-xs font-bold text-white">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white font-medium truncate leading-tight">{user?.name || "Citizen"}</p>
            <p className="text-[11px] text-slate-500 truncate leading-tight">{user?.email || ""}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
