import { useState } from "react"
import {
  Mail, Lock, User, Phone, MapPin, Eye, EyeOff,
  Zap, ArrowRight, UserPlus, KeyRound, ShieldCheck,
  RefreshCw, CheckCircle2
} from "lucide-react"
import { useLang } from "../i18n/LanguageContext"
import LanguageDropdown from "../components/LanguageDropdown"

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
        className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 focus:bg-white/8 transition-all"
      />
      {rightElement && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
      )}
    </div>
  )
}

// â”€â”€ Forgot Password Flow (2-step: request OTP â†’ reset) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function ForgotPassword({ onBack }) {
  const [step, setStep]           = useState(1)   // 1 = enter email, 2 = enter OTP + new pw
  const [email, setEmail]         = useState('')
  const [otp, setOtp]             = useState('')
  const [otpDisplay, setOtpDisplay] = useState('') // shown to user (demo mode)
  const [userName, setUserName]   = useState('')
  const [newPw, setNewPw]         = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw]       = useState(false)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [success, setSuccess]     = useState(false)

  const LoadingDots = () => (
    <span className="flex gap-1 justify-center">
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
    </span>
  )

  async function handleRequestOTP(e) {
    e.preventDefault()
    setError('')
    if (!email.trim()) { setError('Please enter your email address.'); return }
    setLoading(true)
    try {
      const res  = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      })
      const data = await res.json()
      if (data.success) {
        setOtpDisplay(data.otp || '')   // demo: show OTP in UI
        setUserName(data.name || '')
        setStep(2)
      } else {
        setError(data.error || 'Something went wrong.')
      }
    } catch {
      setError('Could not connect to server.')
    }
    setLoading(false)
  }

  async function handleResetPassword(e) {
    e.preventDefault()
    setError('')
    if (!otp.trim() || !newPw || !confirmPw) { setError('Please fill all fields.'); return }
    if (newPw !== confirmPw) { setError('Passwords do not match.'); return }
    if (newPw.length < 6)    { setError('Password must be at least 6 characters.'); return }
    setLoading(true)
    try {
      const res  = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim(), new_password: newPw })
      })
      const data = await res.json()
      if (data.success) {
        setSuccess(true)
      } else {
        setError(data.error || 'Reset failed. Try again.')
      }
    } catch {
      setError('Could not connect to server.')
    }
    setLoading(false)
  }

  // â”€â”€ Success screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (success) {
    return (
      <div className="space-y-5 text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
          <CheckCircle2 size={32} className="text-emerald-400" />
        </div>
        <div>
          <p className="text-lg font-semibold text-white">Password Reset!</p>
          <p className="text-xs text-slate-400 mt-1">Your password has been updated successfully.</p>
        </div>
        <button onClick={onBack}
          className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer">
          <ArrowRight size={15} /> Back to Sign In
        </button>
      </div>
    )
  }

  // â”€â”€ Step 1: Enter email â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (step === 1) {
    return (
      <form onSubmit={handleRequestOTP} className="space-y-4">
        <div>
          <p className="text-lg font-semibold text-white mb-1">Forgot Password?</p>
          <p className="text-xs text-slate-500">Enter your registered email and we'll generate a reset OTP for you.</p>
        </div>

        <div className="relative">
          <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all"
          />
        </div>

        {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{error}</p>}

        <button type="submit" disabled={loading}
          className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
          {loading ? <LoadingDots /> : <><KeyRound size={15} /> Generate OTP</>}
        </button>

        <p className="text-center text-xs text-slate-500">
          Remembered it?{' '}
          <button type="button" onClick={onBack} className="text-blue-400 hover:text-blue-300 cursor-pointer">Back to Sign In</button>
        </p>
      </form>
    )
  }

  // â”€â”€ Step 2: Enter OTP + new password â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <form onSubmit={handleResetPassword} className="space-y-4">
      <div>
        <p className="text-lg font-semibold text-white mb-1">
          Reset Password{userName ? `, ${userName.split(' ')[0]}` : ''}
        </p>
        <p className="text-xs text-slate-500">Enter the OTP and your new password.</p>
      </div>

      {/* Demo OTP display â€” in production this would be sent via email */}
      {otpDisplay && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded px-4 py-3">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck size={13} className="text-amber-400" />
            <span className="text-xs text-amber-300 font-semibold">Your OTP (demo mode)</span>
          </div>
          <p className="text-2xl font-mono font-bold text-white tracking-[0.3em] text-center py-1">{otpDisplay}</p>
          <p className="text-xs text-amber-400/70 text-center mt-1">Valid for 15 minutes &middot; In production this would be emailed</p>
        </div>
      )}

      {/* OTP input */}
      <div className="relative">
        <ShieldCheck size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit OTP"
          value={otp}
          onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
          className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 font-mono tracking-widest transition-all"
        />
      </div>

      {/* New password */}
      <div className="relative">
        <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        <input
          type={showPw ? 'text' : 'password'}
          placeholder="New password"
          value={newPw}
          onChange={e => setNewPw(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all"
        />
        <button type="button" onClick={() => setShowPw(v => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer">
          {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      {/* Confirm password */}
      <div className="relative">
        <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        <input
          type={showPw ? 'text' : 'password'}
          placeholder="Confirm new password"
          value={confirmPw}
          onChange={e => setConfirmPw(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 transition-all"
        />
      </div>

      {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{error}</p>}

      <button type="submit" disabled={loading}
        className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
        {loading ? <LoadingDots /> : <><ShieldCheck size={15} /> Reset Password</>}
      </button>

      <div className="flex items-center justify-between text-xs">
        <button type="button" onClick={() => { setStep(1); setOtpDisplay(''); setOtp('') }}
          className="text-slate-500 hover:text-slate-300 flex items-center gap-1 cursor-pointer transition-colors">
          <RefreshCw size={11} /> Request new OTP
        </button>
        <button type="button" onClick={onBack}
          className="text-blue-400 hover:text-blue-300 cursor-pointer">
          Back to Sign In
        </button>
      </div>
    </form>
  )
}


export default function Auth({ onLogin, onPrivacy, onTerms }) {
  const { tr } = useLang()
  const [tab, setTab] = useState("login")

  const [loginEmail, setLoginEmail]       = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [showLoginPw, setShowLoginPw]     = useState(false)
  const [loginError, setLoginError]       = useState("")
  const [loginLoading, setLoginLoading]   = useState(false)

  const [regName, setRegName]           = useState("")
  const [regEmail, setRegEmail]         = useState("")
  const [regPassword, setRegPassword]   = useState("")
  const [regConfirm, setRegConfirm]     = useState("")
  const [regPhone, setRegPhone]         = useState("")
  const [regState, setRegState]         = useState("")
  const [regCategory, setRegCategory]   = useState("General")
  const [regDob, setRegDob]             = useState("")
  const [showRegPw, setShowRegPw]       = useState(false)
  const [showRegConfirm, setShowRegConfirm] = useState(false)
  const [regError, setRegError]         = useState("")
  const [regLoading, setRegLoading]     = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError("")
    if (!loginEmail || !loginPassword) { setLoginError(tr('auth_fill_all')); return }
    setLoginLoading(true)
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      })
      const data = await res.json()
      if (data.success) { onLogin(data) }
      else { setLoginError(data.error || tr('auth_fill_all')) }
    } catch {
      setLoginError(tr('auth_connecting'))
    } finally { setLoginLoading(false) }
  }

  async function handleRegister(e) {
    e.preventDefault()
    setRegError("")
    if (!regName || !regEmail || !regPassword || !regConfirm) { setRegError(tr('auth_fill_req')); return }
    if (regPassword !== regConfirm) { setRegError(tr('auth_pw_mismatch')); return }
    if (regPassword.length < 6) { setRegError(tr('auth_pw_short')); return }
    setRegLoading(true)
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: regName, email: regEmail, password: regPassword, phone: regPhone, state: regState, category: regCategory, dob: regDob })
      })
      const data = await res.json()
      if (data.success) {
        const loginRes = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: regEmail, password: regPassword })
        })
        const loginData = await loginRes.json()
        if (loginData.success) { onLogin(loginData) }
        else { setTab("login") }
      } else { setRegError(data.error || tr('error_general')) }
    } catch {
      setRegError(tr('auth_connecting'))
    } finally { setRegLoading(false) }
  }

  const LoadingDots = () => (
    <span className="flex gap-1">
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
      <span className="typing-dot w-1.5 h-1.5 rounded-full bg-white inline-block" />
    </span>
  )

  return (
    <div className="min-h-screen bg-[#0B0F14] grid-bg flex items-center justify-center p-4">
      <div className="fixed bottom-1/4 right-1/4 w-80 h-80 orb opacity-20 pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(159,122,234,0.3) 0%, rgba(99,179,237,0.2) 40%, transparent 70%)" }} />

      {/* Language switcher â€” top right */}
      <div className="fixed top-4 right-4 z-50">
        <LanguageDropdown />
      </div>

      <div className="w-full max-w-md fade-in-up">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center"><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" stroke="white" strokeWidth="1.5" fill="none"/><circle cx="7" cy="7" r="2" fill="white"/></svg></div>
          <div>
            <h1 className="text-xl font-bold text-white">CivicAI</h1>
            <p className="text-xs text-slate-500">{tr('nav_platform')}</p>
          </div>
        </div>

        <div className="border border-white/8 rounded-lg p-6 bg-white/[0.02]">
          {tab !== "forgot" && (
            <div className="flex gap-1 p-1 bg-white/5 rounded mb-6">
              <button onClick={() => { setTab("login"); setLoginError("") }}
                className={`flex-1 py-2 rounded text-sm font-medium transition-all cursor-pointer ${tab === "login" ? "btn-primary text-white shadow-lg" : "text-slate-400 hover:text-slate-200"}`}>
                {tr('auth_signin')}
              </button>
              <button onClick={() => { setTab("register"); setRegError("") }}
                className={`flex-1 py-2 rounded text-sm font-medium transition-all cursor-pointer ${tab === "register" ? "btn-primary text-white shadow-lg" : "text-slate-400 hover:text-slate-200"}`}>
                {tr('auth_register')}
              </button>
            </div>
          )}

          {tab === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <p className="text-lg font-semibold text-white mb-1">{tr('auth_welcome')}</p>
                <p className="text-xs text-slate-500">{tr('auth_signin_sub')}</p>
              </div>
              <InputField icon={Mail} type="email" placeholder={tr('auth_email')} value={loginEmail} onChange={e => setLoginEmail(e.target.value)} />
              <InputField icon={Lock} type={showLoginPw ? "text" : "password"} placeholder={tr('auth_password')} value={loginPassword} onChange={e => setLoginPassword(e.target.value)}
                rightElement={<button type="button" onClick={() => setShowLoginPw(v => !v)} aria-label={showLoginPw ? "Hide password" : "Show password"} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showLoginPw ? <EyeOff size={15} /> : <Eye size={15} />}</button>} />
              {loginError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{loginError}</p>}
              <div className="flex justify-end">
                <button type="button" onClick={() => setTab("forgot")}
                  className="text-xs text-slate-500 hover:text-blue-400 transition-colors cursor-pointer flex items-center gap-1">
                  <KeyRound size={11} /> Forgot password?
                </button>
              </div>
              <button type="submit" disabled={loginLoading}
                className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {loginLoading ? <LoadingDots /> : <>{tr('auth_signin')} <ArrowRight size={15} /></>}
              </button>
              <p className="text-center text-xs text-slate-500">
                {tr('auth_no_account')}{' '}
                <button type="button" onClick={() => setTab("register")} className="text-blue-400 hover:text-blue-300 cursor-pointer">{tr('auth_reg_here')}</button>
              </p>
            </form>
          )}

          {tab === "register" && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <p className="text-lg font-semibold text-white mb-1">{tr('auth_create')}</p>
                <p className="text-xs text-slate-500">{tr('auth_create_sub')}</p>
              </div>
              <InputField icon={User}  placeholder={tr('auth_fullname')} value={regName}     onChange={e => setRegName(e.target.value)} />
              <InputField icon={Mail}  type="email" placeholder={tr('auth_email')} value={regEmail} onChange={e => setRegEmail(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <InputField icon={Lock} type={showRegPw ? "text" : "password"} placeholder={tr('auth_password')} value={regPassword} onChange={e => setRegPassword(e.target.value)}
                  rightElement={<button type="button" onClick={() => setShowRegPw(v => !v)} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showRegPw ? <EyeOff size={13} /> : <Eye size={13} />}</button>} />
                <InputField icon={Lock} type={showRegConfirm ? "text" : "password"} placeholder={tr('auth_confirm')} value={regConfirm} onChange={e => setRegConfirm(e.target.value)}
                  rightElement={<button type="button" onClick={() => setShowRegConfirm(v => !v)} className="text-slate-500 hover:text-slate-300 cursor-pointer">{showRegConfirm ? <EyeOff size={13} /> : <Eye size={13} />}</button>} />
              </div>
              <InputField icon={Phone} type="tel" placeholder={tr('auth_phone')} value={regPhone} onChange={e => setRegPhone(e.target.value)} />
              <div className="relative">
                <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <select value={regState} onChange={e => setRegState(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer">
                  <option value="" className="bg-[#0B0F14]">{tr('auth_state')}</option>
                  {INDIAN_STATES.map(s => <option key={s} value={s} className="bg-[#0B0F14]">{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                  <select value={regCategory} onChange={e => setRegCategory(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded pl-9 pr-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all appearance-none cursor-pointer">
                    {CATEGORIES.map(c => <option key={c} value={c} className="bg-[#0B0F14]">{c}</option>)}
                  </select>
                </div>
                <input type="date" value={regDob} onChange={e => setRegDob(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500/50 transition-all" />
              </div>
              {regError && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2">{regError}</p>}
              <button type="submit" disabled={regLoading}
                className="w-full btn-primary text-white py-2.5 rounded text-sm font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {regLoading ? <LoadingDots /> : <>{tr('auth_create')} <UserPlus size={15} /></>}
              </button>
              <p className="text-center text-xs text-slate-500">
                {tr('auth_have_account')}{' '}
                <button type="button" onClick={() => setTab("login")} className="text-blue-400 hover:text-blue-300 cursor-pointer">{tr('auth_sign_here')}</button>
              </p>
            </form>
          )}

          {tab === "forgot" && (
            <ForgotPassword onBack={() => setTab("login")} />
          )}
        </div>
        <p className="text-center text-xs text-slate-600 mt-4">{tr('auth_secure')}</p>
        {(onPrivacy || onTerms) && (
          <p className="text-center text-[10px] text-slate-700 mt-1.5">
            <button onClick={onPrivacy} className="hover:text-slate-500 cursor-pointer transition-colors">Privacy Policy</button>
            <span className="mx-1.5">·</span>
            <button onClick={onTerms} className="hover:text-slate-500 cursor-pointer transition-colors">Terms of Service</button>
          </p>
        )}
      </div>
    </div>
  )
}


