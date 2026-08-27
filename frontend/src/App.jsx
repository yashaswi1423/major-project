import { useState, useEffect } from "react"
import Landing from "./pages/Landing"
import Auth from "./pages/Auth"
import Profile from "./pages/Profile"
import Sidebar from "./components/Sidebar"
import Dashboard from "./components/Dashboard"
import ChatWindow from "./components/ChatWindow"
import DocumentVault from "./components/DocumentVault"
import EligibilityChecker from "./components/EligibilityChecker"

const views = {
  dashboard: Dashboard,
  chat: ChatWindow,
  documents: DocumentVault,
  eligibility: EligibilityChecker,
}

export default function App() {
  const [showApp, setShowApp] = useState(false)
  const [active, setActive] = useState("dashboard")
  const [user, setUser] = useState(null)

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

  return (
    <div className="flex h-screen overflow-hidden bg-[#0B0F14] grid-bg">
      <Sidebar active={active} setActive={setActive} user={user} onLogout={handleLogout} />
      <main className="ml-64 flex-1 overflow-y-auto">
        {active === "profile" ? (
          <Profile user={user} onUserUpdate={handleUserUpdate} />
        ) : View ? (
          <View user={user} />
        ) : null}
      </main>
    </div>
  )
}
