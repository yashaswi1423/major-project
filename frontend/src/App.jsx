import { useState, useEffect } from "react"
import Landing from "./pages/Landing"
import Auth from "./pages/Auth"
import Profile from "./pages/Profile"
import Admin from "./pages/Admin"
import Sidebar from "./components/Sidebar"
import Dashboard from "./components/Dashboard"
import ChatWindow from "./components/ChatWindow"
import DocumentVault from "./components/DocumentVault"
import EligibilityChecker from "./components/EligibilityChecker"
import SavedSchemes from "./components/SavedSchemes"
import { Menu, Zap, Bell } from "lucide-react"

const views = {
  dashboard:   Dashboard,
  chat:        ChatWindow,
  documents:   DocumentVault,
  eligibility: EligibilityChecker,
  saved:       SavedSchemes,
}

const VIEW_LABELS = {
  dashboard:   "Dashboard",
  chat:        "AI Assistant",
  documents:   "Document Vault",
  eligibility: "Eligibility Checker",
  saved:       "Saved Schemes",
  profile:     "Profile",
}

export default function App() {
  const [showApp, setShowApp]         = useState(false)
  const [active, setActive]           = useState("dashboard")
  const [user, setUser]               = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Show admin portal if URL is /admin
  if (window.location.pathname === "/admin") {
    return <Admin />
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("civicai_user")
      if (saved) {
        const parsed = JSON.parse(saved)
        setUser(parsed)
        setShowApp(true)
      }
    } catch {
      localStorage.removeItem("civicai_user")
    }
  }, [])

  function handleLogin(userData) {
    setUser(userData)
    localStorage.setItem("civicai_user", JSON.stringify(userData))
    setShowApp(true)
    setActive("dashboard")
  }

  function handleLogout() {
    setUser(null)
    localStorage.removeItem("civicai_user")
    setShowApp(false)
    setActive("dashboard")
  }

  function handleUserUpdate(updatedUser) {
    setUser(updatedUser)
    localStorage.setItem("civicai_user", JSON.stringify(updatedUser))
  }

  if (!showApp && !user) {
    return <Landing onEnter={() => setShowApp(true)} />
  }

  if (!user) {
    return <Auth onLogin={handleLogin} />
  }

  const View = views[active]

  function handleNav(id) {
    setActive(id)
    setSidebarOpen(false)
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B0F14] grid-bg">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        active={active}
        setActive={handleNav}
        user={user}
        onLogout={handleLogout}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main content — offset by sidebar on md+ */}
      <main className="flex-1 md:ml-64 flex flex-col overflow-hidden min-w-0">
        {/* ── Mobile top bar ── */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-[#0D1117] z-20 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer flex-shrink-0"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>

          {/* Brand */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg btn-primary flex items-center justify-center flex-shrink-0">
              <Zap size={13} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-white font-bold text-sm leading-tight">CivicAI</span>
              <span className="text-slate-500 text-[10px] ml-1.5 hidden xs:inline">{VIEW_LABELS[active]}</span>
            </div>
          </div>

          {/* Current view label */}
          <span className="flex-1 text-center text-slate-400 text-xs font-medium truncate px-2">
            {VIEW_LABELS[active]}
          </span>

          {/* Right placeholder for symmetry */}
          <div className="w-9 flex-shrink-0" />
        </div>

        {/* ── Content area ── */}
        {/* Chat needs to fill height exactly (no scroll wrapper — it manages its own scroll) */}
        {active === "chat" ? (
          <div className="flex-1 min-h-0 overflow-hidden">
            <ChatWindow user={user} />
          </div>
        ) : (
          <div key={active} className="flex-1 overflow-y-auto overflow-x-hidden fade-in-up">
            {active === "profile" ? (
              <Profile user={user} onUserUpdate={handleUserUpdate} />
            ) : View ? (
              <View user={user} />
            ) : null}
          </div>
        )}
      </main>
    </div>
  )
}
