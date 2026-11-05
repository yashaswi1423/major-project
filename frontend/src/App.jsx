import { useState, useEffect } from "react"
import Landing       from "./pages/Landing"
import Auth          from "./pages/Auth"
import Profile       from "./pages/Profile"
import Admin         from "./pages/Admin"
import PrivacyPolicy from "./pages/PrivacyPolicy"
import TermsOfService from "./pages/TermsOfService"
import Sidebar         from "./components/Sidebar"
import Dashboard       from "./components/Dashboard"
import ChatWindow      from "./components/ChatWindow"
import DocumentVault   from "./components/DocumentVault"
import EligibilityChecker from "./components/EligibilityChecker"
import SavedSchemes    from "./components/SavedSchemes"
import { Menu } from "lucide-react"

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
  const [showApp,     setShowApp]     = useState(false)
  const [active,      setActive]      = useState("dashboard")
  const [user,        setUser]        = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [overlay,     setOverlay]     = useState(null) // 'privacy' | 'terms' | null

  // Show admin portal if URL is /admin
  if (window.location.pathname === "/admin") return <Admin />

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

  // Legal overlay pages — available from anywhere
  if (overlay === 'privacy') {
    return <PrivacyPolicy onBack={() => setOverlay(null)} />
  }
  if (overlay === 'terms') {
    return <TermsOfService onBack={() => setOverlay(null)} />
  }

  if (!showApp && !user) {
    return (
      <Landing
        onEnter={() => setShowApp(true)}
        onPrivacy={() => setOverlay('privacy')}
        onTerms={() => setOverlay('terms')}
      />
    )
  }

  if (!user) {
    return (
      <Auth
        onLogin={handleLogin}
        onPrivacy={() => setOverlay('privacy')}
        onTerms={() => setOverlay('terms')}
      />
    )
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
        onPrivacy={() => setOverlay('privacy')}
        onTerms={() => setOverlay('terms')}
      />

      <main className="flex-1 md:ml-64 flex flex-col overflow-hidden min-w-0">
        {/* Mobile top bar */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-white/5 bg-[#0D1117] z-20 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 rounded bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer flex-shrink-0"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center flex-shrink-0">
              <svg width="10" height="10" viewBox="0 0 14 14" fill="none">
                <path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/>
                <circle cx="7" cy="7" r="2" fill="white"/>
              </svg>
            </div>
            <span className="text-white font-semibold text-sm leading-tight">CivicAI</span>
          </div>

          <span className="flex-1 text-center text-slate-400 text-xs font-medium truncate px-2">
            {VIEW_LABELS[active]}
          </span>

          <div className="w-9 flex-shrink-0" />
        </div>

        {/* Content area */}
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
