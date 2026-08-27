import { useState } from "react"
import {
  Mail, Lock, User, Phone, MapPin, Eye, EyeOff,
  Zap, ArrowRight, UserPlus
} from "lucide-react"

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
]

const CATEGORIES = ["General", "OBC", "SC", "ST"]

function InputField({ icon: Icon, type = "text", placeholder, value, onChange, rightElement }) {
  return (
    <div className="relative">
      <Icon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 focus:bg-white/8 transition-all"
      />
      {rightElement && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
      )}
    </div>
  )
}

export default function Auth({ onLogin }) {
  const [tab, setTab] = useState("login")

  const [loginEmail, setLoginEmail] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [showLoginPw, setShowLoginPw] = useState(false)
  const [loginError, setLoginError] = useState("")
  const [loginLoading, setLoginLoading] = useState(false)

  const [regName, setRegName] = useState("")
  const [regEmail, setRegEmail] = useState("")
  const [regPassword, setRegPassword] = useState("")
  const [regConfirm, setRegConfirm] = useState("")
  const [regPhone, setRegPhone] = useState("")
  const [regState, setRegState] = useState("")
  const [regCategory, setRegCategory] = useState("General")
  const [regDob, setRegDob] = useState("")
  const [showRegPw, setShowRegPw] = useState(false)
  const [showRegConfirm, setShowRegConfirm] = useState(false)
  const [regError, setRegError] = useState("")
  const [regLoading, setRegLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError("")
    if (!loginEmail || !loginPassword) { setLoginError("Please fill in all fields."); return }
    setLoginLoading(true)
    try {
      const res = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      })
      const data = await res.json()
      if (data.success) { onLogin(data) }
      else { setLoginError(data.error || "Login failed.") }
    } catch {
      setLoginError("Could not connect to server. Make sure the backend is running.")
    } finally { setLoginLoading(false) }
  }

  async function handleRegister(e) {
    e.preventDefault()
    setRegError("")
    if (!regName || !regEmail || !regPassword || !regConfirm) { setRegError("Name, email and password are required."); return }
    if (regPassword !== regConfirm) { setRegError("Passwords do not match."); return }
    if (regPassword.length < 6) { setRegError("Password must be at least 6 characters."); return }
    setRegLoading(true)
    try {
      const res = await fetch("http://localhost:5000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: regName, email: regEmail, password: regPassword, phone: regPhone, state: regState, category: regCategory, dob: regDob })
      })
      const data = await res.json()
      if (data.success) {
        const loginRes = await fetch("http://localhost:5000/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: regEmail, password: regPassword })
        })
        const loginData = await loginRes.json()
        if (loginData.success) { onLogin(loginData) }
        else { setTab("login") }
      } else { setRegError(data.error || "Registration failed.") }
    } catch {
      setRegError("Could not connect to server. Make sure the backend is running.")
    } finally { setRegLoading(false) }
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] grid-bg flex items-center justify-center p-4">
      <div className="fixed top-1/4 left-1/4 w-96 h-96 orb opacity-30 pointer-events-none" />
      <div className="fixed bottom-1/4 right-1/4 w-80 h-80 orb opacity-20 pointer-events-none" style={{ background: "radial-gradient(circle, rgba(159,122,234,0.3) 0%, rgba(99,179,237,0.2) 40%, transparent 70%)" }} />

      <div className="w-full max-w-md fade-in-up">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl btn-primary flex items-center justify-center glow-blue">
            <Zap size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">CivicAI</h1>
            <p className="text-xs text-slate-500">Gov Services Platform</p>
          </div>
        </div>

        <div className="glass rounded-2xl p-6 glow-blue">
          <div className="flex gap-1 p-1 bg-white/5 rounded-xl mb-6">
            <button onClick={() => { setTab("login"); setLoginError("") }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${tab === "login" ? "btn-primary text-white shadow-lg" : "text-slate-400 hover:text-slate-200"}`}>
              Sign In
            </button>
            <button onClick={() => { setTab("register"); setRegError("") }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${tab === "register" ? "btn-primary text-white shadow-lg" : "text-slate-400 hover:text-slate-200"}`}>
              Register
            </button>
          </div>

          {tab === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-white mb-1">Welcome back</p>
                <p className="text-xs text-slate-500">Sign in to your CivicAI account</p>
              </div>
              <InputField icon={Mail} type="email" placeholder="Email address" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} />
              <InputField icon={Lock} type={showLoginPw ? "text" : "password"} placeholder="Password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)}
                rightElement={<button type="button" onClick={() => setShowLoginPw(v => !v)} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showLoginPw ? <EyeOff size={15} /> : <Eye size={15} />}</button>} />
              {loginError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{loginError}</p>}
              <button type="submit" disabled={loginLoading}
                className="w-full btn-primary text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {loginLoading ? <span className="flex gap-1"><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /></span> : <>Sign In <ArrowRight size={15} /></>}
              </button>
              <p className="text-center text-xs text-slate-500">Don&apos;t have an account? <button type="button" onClick={() => setTab("register")} className="text-blue-400 hover:text-blue-300 cursor-pointer">Register here</button></p>
            </form>
          )}

          {tab === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <p className="text-lg font-semibold text-white mb-1">Create account</p>
                <p className="text-xs text-slate-500">Join CivicAI to access government services</p>
              </div>
              <InputField icon={User} placeholder="Full name" value={regName} onChange={e => setRegName(e.target.value)} />
              <InputField icon={Mail} type="email" placeholder="Email address" value={regEmail} onChange={e => setRegEmail(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <InputField icon={Lock} type={showRegPw ? "text" : "password"} placeholder="Password" value={regPassword} onChange={e => setRegPassword(e.target.value)}
                  rightElement={<button type="button" onClick={() => setShowRegPw(v => !v)} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showRegPw ? <EyeOff size={13} /> : <Eye size={13} />}</button>} />
                <InputField icon={Lock} type={showRegConfirm ? "text" : "password"} placeholder="Confirm" value={regConfirm} onChange={e => setRegConfirm(e.target.value)}
                  rightElement={<button type="button" onClick={() => setShowRegConfirm(v => !v)} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showRegConfirm ? <EyeOff size={13} /> : <Eye size={13} />}</button>} />
              </div>
              <InputField icon={Phone} type="tel" placeholder="Phone number (optional)" value={regPhone} onChange={e => setRegPhone(e.target.value)} />
              <div className="relative">
                <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <select value={regState} onChange={e => setRegState(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer">
                  <option value="" className="bg-[#0B0F14]">Select state (optional)</option>
                  {INDIAN_STATES.map(s => <option key={s} value={s} className="bg-[#0B0F14]">{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <select value={regCategory} onChange={e => setRegCategory(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer">
                    {CATEGORIES.map(c => <option key={c} value={c} className="bg-[#0B0F14]">{c}</option>)}
                  </select>
                </div>
                <input type="date" value={regDob} onChange={e => setRegDob(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all" />
              </div>
              {regError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{regError}</p>}
              <button type="submit" disabled={regLoading}
                className="w-full btn-primary text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {regLoading ? <span className="flex gap-1"><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /><span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" /></span> : <>Create Account <UserPlus size={15} /></>}
              </button>
              <p className="text-center text-xs text-slate-500">Already have an account? <button type="button" onClick={() => setTab("login")} className="text-blue-400 hover:text-blue-300 cursor-pointer">Sign in</button></p>
            </form>
          )}
        </div>
        <p className="text-center text-xs text-slate-600 mt-4">Secure · Private · Government-grade</p>
      </div>
    </div>
  )
}
