import { useState, useEffect, useCallback, Fragment } from "react"
import {
  Users, MessageSquare, FileText, CheckCircle, LogOut,
  Trash2, Shield, RefreshCw, Eye, EyeOff, Zap,
  BarChart2, Search, ChevronDown, ChevronUp, X
} from "lucide-react"

const API = ""  // Use Vite proxy — relative paths work in both dev and prod

const TABS = [
  { id: "overview",   label: "Overview",   icon: BarChart2 },
  { id: "users",      label: "Users",      icon: Users },
  { id: "chats",      label: "Chats",      icon: MessageSquare },
  { id: "documents",  label: "Documents",  icon: FileText },
  { id: "eligibility",label: "Eligibility",icon: CheckCircle },
]

function StatCard({ icon: Icon, label, value, color, bg }) {
  return (
    <div className="glass rounded-2xl p-5 card-hover">
      <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center mb-4`}>
        <Icon size={18} className={color} />
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value ?? "—"}</p>
      <p className="text-white text-sm font-medium mt-1">{label}</p>
    </div>
  )
}

// ── Mini Bar Chart ────────────────────────────────────────────────────────────
function MiniBarChart({ data, labelKey, valueKey, color = "rgba(99,179,237,0.6)", activeColor = "linear-gradient(180deg,#63B3ED,#9F7AEA)" }) {
  const max = Math.max(...data.map(d => d[valueKey]), 1)
  return (
    <div className="flex items-end gap-1.5 h-20">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <div
            className="w-full rounded-t-lg transition-all duration-500"
            style={{
              height: `${Math.max((d[valueKey] / max) * 100, 4)}%`,
              background: i === data.length - 1 ? activeColor : color
            }}
            title={`${d[labelKey]}: ${d[valueKey]}`}
          />
          <span className="text-[10px] text-slate-600 truncate w-full text-center">
            {String(d[labelKey]).slice(5)}
          </span>
        </div>
      ))}
    </div>
  )
}

// ── Overview Tab with Analytics ───────────────────────────────────────────────
function OverviewTab({ stats, setTab, token }) {
  const [analytics, setAnalytics] = useState(null)
  const [loadingAnalytics, setLoadingAnalytics] = useState(true)

  useEffect(() => {
    fetch(`${API}/api/admin/analytics`, { headers: { "X-Admin-Token": token } })
      .then(r => r.ok ? r.json() : null)
      .then(d => { setAnalytics(d); setLoadingAnalytics(false) })
      .catch(() => setLoadingAnalytics(false))
  }, [token])

  const catColors = {
    General: "text-blue-400 bg-blue-500/10",
    OBC:     "text-purple-400 bg-purple-500/10",
    SC:      "text-amber-400 bg-amber-500/10",
    ST:      "text-emerald-400 bg-emerald-500/10",
  }

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard icon={Users}         label="Total Users"        value={stats?.total_users}  color="text-blue-400"    bg="bg-blue-500/10" />
        <StatCard icon={MessageSquare} label="Chat Messages"      value={stats?.total_chats}  color="text-purple-400"  bg="bg-purple-500/10" />
        <StatCard icon={FileText}      label="Documents Uploaded" value={stats?.total_docs}   color="text-amber-400"   bg="bg-amber-500/10" />
        <StatCard icon={CheckCircle}   label="Eligibility Checks" value={stats?.total_elig}   color="text-emerald-400" bg="bg-emerald-500/10" />
      </div>

      {loadingAnalytics ? (
        <div className="grid grid-cols-2 gap-4">
          {[1,2].map(i => <div key={i} className="glass rounded-2xl h-40 shimmer" />)}
        </div>
      ) : analytics && (
        <div className="grid grid-cols-2 gap-4">
          {/* Daily Registrations chart */}
          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-white text-sm font-semibold">User Registrations</h3>
                <p className="text-slate-500 text-xs mt-0.5">Last 7 days</p>
              </div>
              <span className="text-xs text-blue-400 glass px-3 py-1 rounded-full">
                {analytics.daily_registrations?.reduce((s, d) => s + d.count, 0)} total
              </span>
            </div>
            <MiniBarChart data={analytics.daily_registrations || []} labelKey="day" valueKey="count" />
          </div>

          {/* Daily Chat chart */}
          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-white text-sm font-semibold">Chat Volume</h3>
                <p className="text-slate-500 text-xs mt-0.5">Last 7 days</p>
              </div>
              <span className="text-xs text-purple-400 glass px-3 py-1 rounded-full">
                {analytics.daily_chats?.reduce((s, d) => s + d.count, 0)} total
              </span>
            </div>
            <MiniBarChart
              data={analytics.daily_chats || []} labelKey="day" valueKey="count"
              color="rgba(159,122,234,0.4)"
              activeColor="linear-gradient(180deg,#9F7AEA,#63B3ED)"
            />
          </div>

          {/* Category distribution */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-white text-sm font-semibold mb-4">User Categories</h3>
            <div className="space-y-2">
              {Object.entries(analytics.category_distribution || {}).map(([cat, count]) => {
                const total = Object.values(analytics.category_distribution).reduce((a,b)=>a+b, 0)
                const pct = total ? Math.round((count / total) * 100) : 0
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className={`px-2 py-0.5 rounded-full font-medium ${catColors[cat] || 'text-slate-400 bg-white/5'}`}>{cat}</span>
                      <span className="text-slate-400">{count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-700"
                        style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Top States */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-white text-sm font-semibold mb-4">Top States</h3>
            <div className="space-y-2">
              {(analytics.top_states || []).map((s, i) => (
                <div key={s.state} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 text-xs flex items-center justify-center font-bold">{i+1}</span>
                    <span className="text-slate-200 text-sm">{s.state}</span>
                  </div>
                  <span className="text-blue-400 text-sm font-semibold">{s.count}</span>
                </div>
              ))}
              {(!analytics.top_states || analytics.top_states.length === 0) && (
                <p className="text-slate-500 text-xs">No state data yet</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="glass rounded-2xl p-5">
        <h3 className="text-white text-sm font-semibold mb-4">Quick Actions</h3>
        <div className="grid grid-cols-4 gap-3">
          {TABS.filter(t => t.id !== "overview").map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className="glass rounded-xl p-4 card-hover text-center cursor-pointer">
              <Icon size={20} className="text-blue-400 mx-auto mb-2" />
              <p className="text-xs text-slate-300">{label}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Admin Login ───────────────────────────────────────────────────────────────
function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPw, setShowPw]     = useState(false)
  const [error, setError]       = useState("")
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res  = await fetch(`${API}/api/admin/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      })
      const data = await res.json()
      if (data.success) { onLogin(data.token) }
      else { setError(data.error || "Invalid credentials") }
    } catch { setError("Cannot connect to backend") }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] grid-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm fade-in-up">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl btn-primary flex items-center justify-center glow-blue">
            <Zap size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">CivicAI Admin</h1>
            <p className="text-xs text-slate-500">Management Portal</p>
          </div>
        </div>
        <div className="glass rounded-2xl p-6 glow-blue">
          <p className="text-white font-semibold mb-1">Admin Login</p>
          <p className="text-xs text-slate-500 mb-5">Access the database management portal</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Users size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input type="text" placeholder="Username" value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all" />
            </div>
            <div className="relative">
              <Shield size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input type={showPw ? "text" : "password"} placeholder="Password" value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all" />
              <button type="button" onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full btn-primary text-white py-2.5 rounded-xl text-sm font-medium cursor-pointer disabled:opacity-60">
              {loading ? "Logging in..." : "Login to Admin Portal"}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

// ── Main Admin Portal ─────────────────────────────────────────────────────────
export default function Admin() {
  const [token, setToken]       = useState(() => sessionStorage.getItem("admin_token") || "")
  const [tab, setTab]           = useState("overview")
  const [stats, setStats]       = useState(null)
  const [users, setUsers]       = useState([])
  const [chats, setChats]       = useState([])
  const [docs, setDocs]         = useState([])
  const [elig, setElig]         = useState([])
  const [search, setSearch]     = useState("")
  const [loading, setLoading]   = useState(false)
  const [expandedUser, setExpandedUser] = useState(null)

  const [error, setError]       = useState("")

  const handleLogout = useCallback(() => {
    setToken("")
    sessionStorage.removeItem("admin_token")
  }, [])

  // Admin API call: expired/invalid token -> back to the login screen
  const adminFetch = useCallback(async (path, options = {}) => {
    const r = await fetch(`${API}${path}`, { ...options, headers: { "X-Admin-Token": token } })
    if (r.status === 401) { handleLogout(); throw new Error("Session expired") }
    if (!r.ok) throw new Error(`Request failed (${r.status})`)
    return r.json()
  }, [token, handleLogout])

  // Loads one list into state with loading + error handling
  const load = useCallback(async (path, setter) => {
    setLoading(true); setError("")
    try { setter(await adminFetch(path)) }
    catch (e) { if (e.message !== "Session expired") setError("Could not load data from the backend.") }
    finally { setLoading(false) }
  }, [adminFetch])

  const fetchStats = useCallback(() => adminFetch("/api/admin/stats").then(setStats).catch(() => {}), [adminFetch])
  const fetchUsers = useCallback(() => load("/api/admin/users", setUsers), [load])
  const fetchChats = useCallback((uid = "") =>
    load(uid ? `/api/admin/chats?user_id=${encodeURIComponent(uid)}` : "/api/admin/chats", setChats), [load])
  const fetchDocs  = useCallback(() => load("/api/admin/documents", setDocs), [load])
  const fetchElig  = useCallback(() => load("/api/admin/eligibility", setElig), [load])

  const refreshTab = useCallback((which) => {
    if (which === "users")       return fetchUsers()
    if (which === "chats")       return fetchChats()
    if (which === "documents")   return fetchDocs()
    if (which === "eligibility") return fetchElig()
  }, [fetchUsers, fetchChats, fetchDocs, fetchElig])

  // load the overview numbers once logged in (async fetch, not a synchronous state update)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (token) fetchStats()
  }, [token, fetchStats])

  function changeTab(id) {
    setTab(id)
    setSearch("")
    if (token) refreshTab(id)
  }

  function handleLogin(t) {
    setToken(t)
    sessionStorage.setItem("admin_token", t)
  }

  async function deleteUser(id) {
    if (!confirm("Delete this user and all their data (including uploaded files)?")) return
    try { await adminFetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" }) }
    catch { setError("Could not delete the user.") }
    fetchUsers()
    fetchStats()
  }

  async function verifyDoc(id) {
    try { await adminFetch(`/api/admin/documents/${encodeURIComponent(id)}/verify`, { method: "PUT" }) }
    catch { setError("Could not verify the document.") }
    fetchDocs()
  }

  function viewDoc(id) {
    window.open(`${API}/api/admin/documents/${encodeURIComponent(id)}/view?token=${encodeURIComponent(token)}`,
                "_blank", "noopener")
  }

  if (!token) return <AdminLogin onLogin={handleLogin} />

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.state?.toLowerCase().includes(search.toLowerCase())
  )

  const filteredDocs = docs.filter(d =>
    d.name?.toLowerCase().includes(search.toLowerCase()) ||
    d.user_id?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-[#0B0F14] grid-bg flex">
      {/* Sidebar */}
      <aside className="w-56 h-screen flex flex-col glass border-r border-white/5 fixed left-0 top-0 z-40">
        <div className="p-5 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg btn-primary flex items-center justify-center">
              <Zap size={13} className="text-white" />
            </div>
            <div>
              <p className="text-white text-sm font-semibold">CivicAI Admin</p>
              <p className="text-xs text-slate-500">Management Portal</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => changeTab(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all cursor-pointer
                ${tab === id ? "active-nav text-blue-300 font-medium" : "text-slate-400 hover:text-slate-200 hover:bg-white/5"}`}>
              <Icon size={15} /> {label}
              {id === "users"     && stats && <span className="ml-auto text-xs text-slate-500">{stats.total_users}</span>}
              {id === "chats"     && stats && <span className="ml-auto text-xs text-slate-500">{stats.total_chats}</span>}
              {id === "documents" && stats && <span className="ml-auto text-xs text-slate-500">{stats.total_docs}</span>}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-white/5">
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-500 hover:text-red-400 hover:bg-red-500/5 transition-all cursor-pointer">
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="ml-56 flex-1 p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white capitalize">{tab === "overview" ? "Dashboard Overview" : tab}</h1>
            <p className="text-xs text-slate-500 mt-0.5">CivicAI Admin Portal · SQLite Database</p>
          </div>
          <button onClick={() => { fetchStats(); refreshTab(tab) }}
            className="flex items-center gap-2 glass px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white transition-all cursor-pointer">
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-xs">{error}</div>
        )}

        {/* ── OVERVIEW ── */}
        {tab === "overview" && (
          <OverviewTab stats={stats} setTab={changeTab} token={token} />
        )}

        {/* ── USERS ── */}
        {tab === "users" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search by name, email, state..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all" />
                {search && <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"><X size={13} /></button>}
              </div>
              <span className="text-xs text-slate-500">{filteredUsers.length} users</span>
            </div>

            <div className="glass rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-xs text-slate-500 uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Name</th>
                    <th className="text-left px-4 py-3">Email</th>
                    <th className="text-left px-4 py-3">Category</th>
                    <th className="text-left px-4 py-3">State</th>
                    <th className="text-left px-4 py-3">Joined</th>
                    <th className="text-left px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">Loading...</td></tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">No users found</td></tr>
                  ) : filteredUsers.map(u => (
                    <Fragment key={u.id}>
                      <tr className="border-b border-white/5 hover:bg-white/3 transition-all">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-bold text-white">{u.name?.[0]?.toUpperCase()}</span>
                            </div>
                            <span className="text-white font-medium">{u.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{u.email}</td>
                        <td className="px-4 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300 border border-blue-500/20">{u.category || "General"}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{u.state || "—"}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{u.created_at?.split(" ")[0]}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button onClick={() => setExpandedUser(expandedUser === u.id ? null : u.id)}
                              className="text-xs text-blue-400 hover:text-blue-300 cursor-pointer flex items-center gap-1">
                              {expandedUser === u.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />} View
                            </button>
                            <button onClick={() => { setTab("chats"); fetchChats(u.id) }}
                              className="text-xs text-purple-400 hover:text-purple-300 cursor-pointer">
                              Chats
                            </button>
                            <button onClick={() => deleteUser(u.id)}
                              className="text-xs text-red-400 hover:text-red-300 cursor-pointer">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedUser === u.id && (
                        <tr className="bg-white/2 border-b border-white/5">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="grid grid-cols-4 gap-4 text-xs">
                              {[['User ID', u.id],['Phone', u.phone || '—'],['DOB', u.dob || '—'],['Email', u.email]].map(([k,v]) => (
                                <div key={k}>
                                  <p className="text-slate-500 mb-0.5">{k}</p>
                                  <p className="text-slate-200 font-mono truncate">{v}</p>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── CHATS ── */}
        {tab === "chats" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">{chats.length} messages (last 200)</p>
              <button onClick={() => fetchChats()} className="text-xs text-blue-400 cursor-pointer hover:text-blue-300">Show all</button>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-xs text-slate-500 uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Role</th>
                    <th className="text-left px-4 py-3">Message</th>
                    <th className="text-left px-4 py-3">User ID</th>
                    <th className="text-left px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={4} className="text-center py-8 text-slate-500">Loading...</td></tr>
                  ) : chats.length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-8 text-slate-500">No chats yet</td></tr>
                  ) : chats.map(c => (
                    <tr key={c.id} className="border-b border-white/5 hover:bg-white/3 transition-all">
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                          ${c.role === 'user' ? 'bg-blue-500/10 text-blue-300' : 'bg-purple-500/10 text-purple-300'}`}>
                          {c.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-300 max-w-xs truncate">{c.message}</td>
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs truncate max-w-32">{c.user_id?.slice(0,16)}...</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{c.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── DOCUMENTS ── */}
        {tab === "documents" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search documents..."
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all" />
              </div>
              <span className="text-xs text-slate-500">{filteredDocs.length} documents</span>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-xs text-slate-500 uppercase tracking-wider">
                    <th className="text-left px-4 py-3">File Name</th>
                    <th className="text-left px-4 py-3">User</th>
                    <th className="text-left px-4 py-3">Size</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-left px-4 py-3">Uploaded</th>
                    <th className="text-left px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">Loading...</td></tr>
                  ) : filteredDocs.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">No documents yet</td></tr>
                  ) : filteredDocs.map(d => (
                    <tr key={d.id} className="border-b border-white/5 hover:bg-white/3 transition-all">
                      <td className="px-4 py-3 text-white font-medium">{d.name}</td>
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs">{d.user_id?.slice(0,16)}...</td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{d.size ? `${Math.round(d.size/1024)} KB` : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                          ${d.status === 'verified' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                          {d.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{d.timestamp?.split(" ")[0]}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <button onClick={() => viewDoc(d.id)}
                            className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer">
                            <Eye size={12} /> View
                          </button>
                          {d.status !== 'verified' && (
                            <button onClick={() => verifyDoc(d.id)}
                              className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer">
                              <CheckCircle size={12} /> Verify
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── ELIGIBILITY ── */}
        {tab === "eligibility" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">{elig.length} checks (last 100)</p>
            <div className="glass rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5 text-xs text-slate-500 uppercase tracking-wider">
                    <th className="text-left px-4 py-3">User</th>
                    <th className="text-left px-4 py-3">Age</th>
                    <th className="text-left px-4 py-3">Income</th>
                    <th className="text-left px-4 py-3">Category</th>
                    <th className="text-left px-4 py-3">State</th>
                    <th className="text-left px-4 py-3">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">Loading...</td></tr>
                  ) : elig.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-8 text-slate-500">No checks yet</td></tr>
                  ) : elig.map(e => (
                    <tr key={e.id} className="border-b border-white/5 hover:bg-white/3 transition-all">
                      <td className="px-4 py-3 text-slate-500 font-mono text-xs">{e.user_id?.slice(0,16)}...</td>
                      <td className="px-4 py-3 text-white">{e.age || "—"}</td>
                      <td className="px-4 py-3 text-slate-300">{e.income ? `₹${Number(e.income).toLocaleString()}` : "—"}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-300">{e.category || "—"}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{e.state || "—"}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{e.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
