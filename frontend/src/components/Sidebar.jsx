import {
  LayoutDashboard, MessageSquare, FolderOpen, CheckCircle,
  Settings, LogOut, User, Bookmark, X, FileText
} from "lucide-react"
import { useLang } from "../i18n/LanguageContext"
import LanguageDropdown from "./LanguageDropdown"
import Notifications from "./Notifications"

// Deterministic initials from name
function getInitials(name) {
  if (!name) return "?"
  const parts = name.trim().split(" ").filter(Boolean)
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// Single neutral avatar colour — no colourful gradients
const AVATAR_BG = "bg-slate-700"

export default function Sidebar({ active, setActive, user, onLogout, open, onClose, onPrivacy, onTerms }) {
  const { tr } = useLang()
  const initials = getInitials(user?.name)

  const navItems = [
    { icon: LayoutDashboard, label: tr('nav_dashboard'),  id: "dashboard" },
    { icon: MessageSquare,   label: tr('nav_chat'),        id: "chat"       },
    { icon: FolderOpen,      label: tr('nav_documents'),   id: "documents"  },
    { icon: CheckCircle,     label: tr('nav_eligibility'), id: "eligibility"},
    { icon: Bookmark,        label: "Saved Schemes",       id: "saved"      },
    { icon: User,            label: tr('nav_profile'),     id: "profile"    },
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

      {/* Brand */}
      <div className="px-4 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center flex-shrink-0">
            <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/>
              <circle cx="7" cy="7" r="2" fill="white"/>
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-white text-sm block leading-tight">CivicAI</span>
            <p className="text-[10px] text-slate-500 truncate leading-tight">{tr('nav_platform')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-3">
          <Notifications user={user} />
          <LanguageDropdown />
          <button
            onClick={onClose}
            className="md:hidden w-7 h-7 rounded bg-white/5 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer transition-colors ml-auto"
            aria-label="Close menu"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] text-slate-600 uppercase tracking-widest px-3 mb-2">Navigation</p>
        {navItems.map(({ icon: Icon, label, id }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm transition-all duration-150 cursor-pointer
              ${active === id
                ? "active-nav text-blue-300 font-medium"
                : "text-slate-400 hover:text-slate-100 hover:bg-white/5"}`}
          >
            <Icon size={15} className="flex-shrink-0" />
            <span className="flex-1 text-left truncate">{label}</span>
            {id === "chat" && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
            )}
          </button>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-3 pt-2 border-t border-white/5 space-y-0.5">
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm text-slate-400 hover:text-slate-200 hover:bg-white/5 transition-all cursor-pointer">
          <Settings size={15} className="flex-shrink-0" />
          <span className="truncate">{tr('nav_settings')}</span>
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm text-slate-500 hover:text-red-400 hover:bg-red-500/5 transition-all cursor-pointer"
        >
          <LogOut size={15} className="flex-shrink-0" />
          <span className="truncate">{tr('nav_signout')}</span>
        </button>

        {/* User card — no gradient, just a flat neutral container */}
        <div className="mt-2 p-3 rounded border border-white/8 bg-white/[0.03] flex items-center gap-3">
          <div className={`w-8 h-8 rounded ${AVATAR_BG} flex items-center justify-center flex-shrink-0`}>
            <span className="text-xs font-semibold text-slate-200">{initials}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white font-medium truncate leading-tight">{user?.name || "Citizen"}</p>
            <p className="text-[11px] text-slate-500 truncate leading-tight">{user?.email || ""}</p>
          </div>
        </div>

        {/* Legal links */}
        <div className="flex items-center gap-3 px-1 pt-2">
          <button onClick={onPrivacy} className="text-[10px] text-slate-600 hover:text-slate-400 cursor-pointer transition-colors">
            Privacy Policy
          </button>
          <span className="text-slate-700 text-[10px]">·</span>
          <button onClick={onTerms} className="text-[10px] text-slate-600 hover:text-slate-400 cursor-pointer transition-colors">
            Terms
          </button>
        </div>
      </div>
    </aside>
  )
}
