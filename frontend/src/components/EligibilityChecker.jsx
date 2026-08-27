import { useState } from 'react'
import {
  Sparkles, ChevronRight, Star, Users, Home, GraduationCap,
  Briefcase, Heart, X, ExternalLink, Phone, CheckCircle,
  AlertCircle, FileText, ListChecks, BookOpen, Wheat, Shield
} from 'lucide-react'

const schemeIcons = {
  housing: Home, education: GraduationCap, employment: Briefcase,
  health: Heart, agriculture: Wheat, pension: Users,
  insurance: Shield, welfare: Users
}

const categoryColors = {
  housing:    { bg: 'bg-blue-500/10',   text: 'text-blue-400',   border: 'border-blue-500/20' },
  education:  { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
  employment: { bg: 'bg-amber-500/10',  text: 'text-amber-400',  border: 'border-amber-500/20' },
  health:     { bg: 'bg-rose-500/10',   text: 'text-rose-400',   border: 'border-rose-500/20' },
  agriculture:{ bg: 'bg-green-500/10',  text: 'text-green-400',  border: 'border-green-500/20' },
  pension:    { bg: 'bg-cyan-500/10',   text: 'text-cyan-400',   border: 'border-cyan-500/20' },
  insurance:  { bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/20' },
  welfare:    { bg: 'bg-teal-500/10',   text: 'text-teal-400',   border: 'border-teal-500/20' },
}

// ── Scheme Detail Modal ────────────────────────────────────────────────────────
function SchemeModal({ scheme, onClose }) {
  if (!scheme) return null
  const Icon   = schemeIcons[scheme.category] || Users
  const colors = categoryColors[scheme.category] || categoryColors.welfare

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto glass rounded-2xl border border-white/10 shadow-2xl fade-in-up"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className={`p-5 border-b border-white/5 ${colors.bg} rounded-t-2xl`}>
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 ${colors.bg} border ${colors.border} rounded-xl flex items-center justify-center flex-shrink-0`}>
              <Icon size={22} className={colors.text} />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-white leading-tight">{scheme.name}</h2>
              <p className={`text-sm font-semibold ${colors.text} mt-0.5`}>{scheme.benefit}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${colors.bg} ${colors.text} border ${colors.border} capitalize`}>
                  {scheme.category}
                </span>
                <span className="text-xs text-emerald-400 font-semibold">{scheme.match}% match</span>
                {scheme.doc_readiness > 0 && (
                  <span className="text-xs text-blue-300 glass px-2 py-0.5 rounded-full">
                    {scheme.doc_readiness} docs ready
                  </span>
                )}
              </div>
            </div>
            <button onClick={onClose}
              className="text-slate-400 hover:text-white transition-colors cursor-pointer flex-shrink-0 mt-1">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Description */}
          <p className="text-slate-300 text-sm leading-relaxed">{scheme.description}</p>

          {/* Eligibility Criteria */}
          <div>
            <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
              <ListChecks size={15} className="text-blue-400" /> Eligibility Criteria
            </h3>
            <div className="space-y-2">
              {(scheme.eligibility_criteria || []).map((c, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <CheckCircle size={13} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                  <p className="text-slate-300 text-xs leading-relaxed">{c}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Required Documents */}
          <div>
            <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
              <FileText size={15} className="text-purple-400" /> Required Documents
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(scheme.required_docs || []).map((doc, i) => {
                const isReady   = (scheme.ready_docs || []).includes(doc)
                const isMissing = (scheme.missing_docs || []).includes(doc)
                return (
                  <div key={i} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs
                    ${isReady   ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                    : isMissing ? 'bg-amber-500/10 border border-amber-500/20 text-amber-300'
                    : 'bg-white/5 border border-white/8 text-slate-300'}`}>
                    {isReady
                      ? <CheckCircle size={11} className="text-emerald-400 flex-shrink-0" />
                      : <AlertCircle size={11} className="text-amber-400 flex-shrink-0" />}
                    {doc}
                  </div>
                )
              })}
            </div>
            {(scheme.ready_docs?.length > 0 || scheme.missing_docs?.length > 0) && (
              <div className="mt-2 flex gap-3 text-xs">
                {scheme.ready_docs?.length > 0 && (
                  <span className="text-emerald-400">✓ {scheme.ready_docs.length} doc(s) already uploaded</span>
                )}
                {scheme.missing_docs?.length > 0 && (
                  <span className="text-amber-400">⚠ {scheme.missing_docs.length} doc(s) still needed</span>
                )}
              </div>
            )}
          </div>

          {/* How to Apply */}
          <div>
            <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
              <BookOpen size={15} className="text-amber-400" /> How to Apply
            </h3>
            <div className="space-y-2">
              {(scheme.how_to_apply || []).map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 text-xs flex items-center justify-center flex-shrink-0 font-semibold mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-slate-300 text-xs leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer: Portal + Helpline */}
          <div className="flex gap-3 pt-1">
            {scheme.portal && (
              <a href={scheme.portal} target="_blank" rel="noopener noreferrer"
                className="flex-1 btn-primary text-white text-xs py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 cursor-pointer">
                <ExternalLink size={13} /> Apply Online
              </a>
            )}
            {scheme.helpline && (
              <div className="flex items-center gap-2 glass px-4 py-2.5 rounded-xl text-xs text-slate-300">
                <Phone size={13} className="text-emerald-400" />
                Helpline: <span className="text-white font-medium">{scheme.helpline}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function EligibilityChecker({ user }) {
  const [form, setForm] = useState({
    age:       user?.dob ? String(new Date().getFullYear() - new Date(user.dob).getFullYear()) : '',
    income:    '',
    category:  user?.category || '',
    state:     user?.state || '',
    gender:    '',
    education: '',
  })
  const [result, setResult]       = useState(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [selected, setSelected]   = useState(null)

  const normalizeCategory = (val) => {
    const map = { 'general':'General','gen':'General','obc':'OBC','sc':'SC','scheduled caste':'SC','st':'ST','scheduled tribe':'ST' }
    return map[val.toLowerCase().trim()] || val.trim()
  }

  const handleCheck = async () => {
    if (!form.age || !form.income || !form.category) {
      setError('Please fill in Age, Income and Category at minimum.')
      return
    }
    setError('')
    setLoading(true)
    const payload = {
      ...form,
      category: normalizeCategory(form.category),
      gender: form.gender ? form.gender.charAt(0).toUpperCase() + form.gender.slice(1).toLowerCase() : '',
      user_id: user?.user_id || 'default_user',
    }
    try {
      const res  = await fetch('/api/eligibility', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.error) { setError(data.error); setLoading(false); return }
      setResult(data)
    } catch {
      setError('Could not connect to backend. Make sure Flask server is running on port 5000.')
    }
    setLoading(false)
  }

  const fields = [
    { key: 'age',       label: 'Age',              placeholder: 'e.g. 28',           type: 'number' },
    { key: 'income',    label: 'Annual Income (₹)', placeholder: 'e.g. 250000',       type: 'number' },
    { key: 'category',  label: 'Category',          placeholder: 'General/OBC/SC/ST', type: 'text'   },
    { key: 'state',     label: 'State',             placeholder: 'e.g. Maharashtra',  type: 'text'   },
    { key: 'gender',    label: 'Gender',            placeholder: 'Male/Female/Other', type: 'text'   },
    { key: 'education', label: 'Education Level',   placeholder: 'e.g. Graduate',     type: 'text'   },
  ]

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      {selected && <SchemeModal scheme={selected} onClose={() => setSelected(null)} />}

      <div>
        <h1 className="text-xl font-semibold text-white">Eligibility Checker</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Fill in your details — we also consider your uploaded documents and profile automatically
        </p>
      </div>

      {/* Form */}
      <div className="glass rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Sparkles size={16} className="text-purple-400" />
          <span className="text-sm font-medium text-white">Personal Information</span>
          {user && (
            <span className="ml-auto text-xs text-blue-300 glass px-3 py-1 rounded-full">
              Profile auto-filled
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {fields.map(f => (
            <div key={f.key}>
              <label className="text-xs text-slate-400 mb-1.5 block">{f.label}</label>
              <input
                type={f.type} placeholder={f.placeholder} value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/50 focus:bg-blue-500/5 transition-all"
              />
            </div>
          ))}
        </div>
        <button onClick={handleCheck} disabled={loading}
          className="mt-5 btn-primary text-white text-sm px-6 py-2.5 rounded-xl font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50">
          {loading
            ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analyzing...</>
            : <><Sparkles size={15} /> Check Eligibility</>}
        </button>
        {error && (
          <div className="mt-3 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-xs">{error}</div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4 fade-in-up">
          {/* Summary */}
          <div className={`rounded-2xl p-5 border ${result.count > 0 ? 'bg-gradient-to-r from-blue-500/15 to-purple-500/10 border-blue-500/20 glow-blue' : 'bg-amber-500/10 border-amber-500/20'}`}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 btn-primary rounded-2xl flex items-center justify-center">
                <Star size={20} className="text-white" />
              </div>
              <div className="flex-1">
                {result.count > 0 ? (
                  <>
                    <p className="text-white font-semibold text-lg">You qualify for {result.count} scheme{result.count > 1 ? 's' : ''}</p>
                    <p className="text-blue-300 text-sm">Based on your profile · AI confidence: High</p>
                  </>
                ) : (
                  <>
                    <p className="text-white font-semibold text-lg">No schemes matched your profile</p>
                    <p className="text-amber-300 text-sm">Try adjusting your category (General/OBC/SC/ST) or income</p>
                  </>
                )}
              </div>
              {result.context?.docs_uploaded > 0 && (
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-slate-400">Documents considered</p>
                  <p className="text-blue-300 font-semibold text-sm">{result.context.docs_uploaded} uploaded</p>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500 px-1">Click any scheme card to see full details, how to apply, and required documents.</p>

          {/* Scheme Cards */}
          <div className="space-y-3">
            {result.schemes.map((scheme, i) => {
              const Icon   = schemeIcons[scheme.category] || Users
              const colors = categoryColors[scheme.category] || categoryColors.welfare
              return (
                <button key={i} onClick={() => setSelected(scheme)}
                  className="w-full glass rounded-2xl p-4 card-hover flex items-center gap-4 text-left cursor-pointer group">
                  <div className={`w-10 h-10 ${colors.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                    <Icon size={18} className={colors.text} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium">{scheme.name}</p>
                    <p className="text-slate-500 text-xs mt-0.5">{scheme.benefit}</p>
                    {scheme.ready_docs?.length > 0 && (
                      <p className="text-emerald-400 text-xs mt-1">
                        <CheckCircle size={10} className="inline mr-1" />
                        {scheme.ready_docs.length} document{scheme.ready_docs.length > 1 ? 's' : ''} ready
                        {scheme.missing_docs?.length > 0 && <span className="text-amber-400 ml-2">· {scheme.missing_docs.length} missing</span>}
                      </p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-emerald-400 text-sm font-semibold">{scheme.match}%</div>
                    <div className="text-xs text-slate-600">match</div>
                  </div>
                  <ChevronRight size={16} className="text-slate-500 group-hover:text-blue-400 transition-colors" />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
