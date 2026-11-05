import { useState, useEffect } from 'react'
import {
  Sparkles, ChevronRight, Star, Users, Home, GraduationCap,
  Briefcase, Heart, X, ExternalLink, Phone, CheckCircle,
  AlertCircle, FileText, ListChecks, BookOpen, Wheat, Shield,
  IndianRupee, Loader2, ArrowRight, Clock, Search, Bookmark,
  BookmarkCheck, Filter
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const FOCUSED_CATEGORIES = ['education', 'employment', 'pension', 'insurance', 'agriculture', 'welfare']

const schemeIcons = {
  housing:    Home,
  education:  GraduationCap,
  employment: Briefcase,
  health:     Heart,
  agriculture:Wheat,
  pension:    Users,
  insurance:  Shield,
  welfare:    IndianRupee,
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

// â”€â”€ Scheme Detail Modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SchemeModal({ scheme, onClose, user, savedSchemes, onToggleSave }) {
  const { tr, lang } = useLang()
  const [guideLoading, setGuideLoading] = useState(false)
  const [guide, setGuide]               = useState('')
  const [guideError, setGuideError]     = useState('')

  if (!scheme) return null
  const Icon    = schemeIcons[scheme.category] || Users
  const colors  = categoryColors[scheme.category] || categoryColors.welfare
  const isSaved = savedSchemes?.includes(scheme.name)

  async function fetchGuide() {
    setGuideLoading(true)
    setGuideError('')
    setGuide('')
    try {
      const res  = await fetch('/api/scheme/apply-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheme_name: scheme.name, user_id: user?.user_id || 'default_user', lang })
      })
      const data = await res.json()
      if (data.guide) setGuide(data.guide)
      else setGuideError('Could not generate guide. Try again.')
    } catch {
      setGuideError('Could not connect to backend.')
    }
    setGuideLoading(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-white/10 rounded-lg shadow-2xl fade-in-scale bg-[#0D1117]"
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
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`text-xs px-2 py-0.5 rounded-full ${colors.bg} ${colors.text} border ${colors.border} capitalize`}>
                  {scheme.category}
                </span>
                <span className="text-xs text-emerald-400 font-semibold">{scheme.match}% {tr('modal_match')}</span>
                {scheme.doc_readiness > 0 && (
                  <span className="text-xs text-blue-300 glass px-2 py-0.5 rounded-full">
                    {scheme.doc_readiness} {tr('modal_docs_ready')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 mt-1">
              {/* Bookmark button inside modal */}
              <button
                onClick={() => onToggleSave(scheme)}
                title={isSaved ? 'Remove bookmark' : 'Bookmark this scheme'}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${isSaved ? 'text-amber-400 bg-amber-500/15' : 'text-slate-400 hover:text-amber-400 hover:bg-amber-500/10'}`}>
                {isSaved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              </button>
              <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <X size={20} />
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-slate-300 text-sm leading-relaxed">{scheme.description}</p>

          {/* Eligibility Criteria */}
          <div>
            <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
              <ListChecks size={15} className="text-blue-400" /> {tr('modal_eligibility')}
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
              <FileText size={15} className="text-purple-400" /> {tr('modal_docs')}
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
                  <span className="text-emerald-400">âœ“ {scheme.ready_docs.length} {tr('modal_ready')}</span>
                )}
                {scheme.missing_docs?.length > 0 && (
                  <span className="text-amber-400">âš  {scheme.missing_docs.length} {tr('modal_missing')}</span>
                )}
              </div>
            )}
          </div>

          {/* How to Apply */}
          <div>
            <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
              <BookOpen size={15} className="text-amber-400" /> {tr('modal_apply')}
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

          {/* AI Personalised Guide */}
          <div className="border border-blue-500/20 rounded-lg overflow-hidden">
            <div className="bg-blue-500/8 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-purple-400" />
                <span className="text-sm font-semibold text-white">AI Personalised Guide</span>
                <span className="text-xs text-slate-500">â€” based on your profile & documents</span>
              </div>
              {!guide && !guideLoading && (
                <button onClick={fetchGuide}
                  className="flex items-center gap-1.5 btn-primary text-white text-xs px-3 py-1.5 rounded cursor-pointer">
                  <ArrowRight size={12} /> Generate
                </button>
              )}
            </div>
            {guideLoading && (
              <div className="px-4 py-6 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <Loader2 size={16} className="animate-spin text-purple-400" />
                Gemini is generating your personalised guideâ€¦
              </div>
            )}
            {guideError && (
              <div className="px-4 py-3 text-xs text-red-400 bg-red-500/10">{guideError}</div>
            )}
            {guide && (
              <div className="px-4 py-4">
                <div className="text-slate-200 text-xs leading-relaxed whitespace-pre-wrap">{guide}</div>
                <button onClick={fetchGuide}
                  className="mt-3 flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 cursor-pointer">
                  <Loader2 size={11} /> Regenerate
                </button>
              </div>
            )}
          </div>

          {/* Footer links */}
          <div className="flex gap-3 pt-1">
            {scheme.portal && (
              <a href={scheme.portal} target="_blank" rel="noopener noreferrer"
                className="flex-1 btn-primary text-white text-xs py-2.5 rounded-xl font-medium flex items-center justify-center gap-2 cursor-pointer">
                <ExternalLink size={13} /> {tr('modal_apply_btn')}
              </a>
            )}
            {scheme.helpline && (
              <div className="flex items-center gap-2 glass px-4 py-2.5 rounded-xl text-xs text-slate-300">
                <Phone size={13} className="text-emerald-400" />
                {tr('modal_helpline')}: <span className="text-white font-medium">{scheme.helpline}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// â”€â”€ Main Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function EligibilityChecker({ user }) {
  const { tr } = useLang()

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

  // Search / filter state
  const [search, setSearch]         = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  // Saved schemes
  const [savedSchemes, setSavedSchemes] = useState([])
  const [saveLoading, setSaveLoading]   = useState('')

  // Load saved scheme names on mount
  useEffect(() => {
    const uid = user?.user_id || 'default_user'
    fetch(`/api/saved-schemes?user_id=${uid}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setSavedSchemes(data.map(s => s.scheme_name))
      })
      .catch(() => {})
  }, [user])

  const handleToggleSave = async (scheme) => {
    const uid = user?.user_id || 'default_user'
    const isSaved = savedSchemes.includes(scheme.name)
    setSaveLoading(scheme.name)
    try {
      if (isSaved) {
        await fetch(`/api/saved-schemes/${encodeURIComponent(scheme.name)}?user_id=${uid}`, { method: 'DELETE' })
        setSavedSchemes(prev => prev.filter(n => n !== scheme.name))
      } else {
        await fetch('/api/saved-schemes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: uid, scheme })
        })
        setSavedSchemes(prev => [...prev, scheme.name])
      }
    } catch { /* ignore */ }
    setSaveLoading('')
  }

  const normalizeCategory = (val) => {
    const map = { 'general':'General','gen':'General','obc':'OBC','sc':'SC','scheduled caste':'SC','st':'ST','scheduled tribe':'ST' }
    return map[val.toLowerCase().trim()] || val.trim()
  }

  const handleCheck = async () => {
    if (!form.age || !form.income || !form.category) {
      setError(tr('elig_fill_req'))
      return
    }
    setError('')
    setSearch('')
    setActiveFilter('all')
    setLoading(true)
    const payload = {
      ...form,
      category: normalizeCategory(form.category),
      gender: form.gender ? form.gender.charAt(0).toUpperCase() + form.gender.slice(1).toLowerCase() : '',
      user_id: user?.user_id || 'default_user',
      scheme_focus: 'financial_education',
    }
    try {
      const res  = await fetch('/api/eligibility', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (data.error) { setError(data.error); setLoading(false); return }
      const filtered = {
        ...data,
        schemes: (data.schemes || []).filter(s => FOCUSED_CATEGORIES.includes(s.category)),
      }
      filtered.count = filtered.schemes.length
      setResult(filtered)
    } catch {
      setError(tr('elig_no_backend'))
    }
    setLoading(false)
  }

  // Apply search + category filter on results
  const displayedSchemes = result?.schemes?.filter(s => {
    const matchSearch = !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.benefit.toLowerCase().includes(search.toLowerCase())
    const matchFilter = activeFilter === 'all' || s.category === activeFilter
    return matchSearch && matchFilter
  }) || []

  const availableCategories = result
    ? [...new Set(result.schemes.map(s => s.category))]
    : []

  const fields = [
    { key: 'age',       label: tr('elig_age'),       placeholder: tr('elig_age_ph'),    type: 'number' },
    { key: 'income',    label: tr('elig_income'),     placeholder: tr('elig_income_ph'), type: 'number' },
    { key: 'category',  label: tr('elig_category'),   placeholder: tr('elig_cat_ph'),   type: 'text'   },
    { key: 'state',     label: tr('elig_state'),      placeholder: tr('elig_state_ph'), type: 'text'   },
    { key: 'gender',    label: tr('elig_gender'),     placeholder: tr('elig_gender_ph'),type: 'text'   },
    { key: 'education', label: tr('elig_education'),  placeholder: tr('elig_edu_ph'),   type: 'text'   },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-3xl">
      {selected && (
        <SchemeModal
          scheme={selected}
          onClose={() => setSelected(null)}
          user={user}
          savedSchemes={savedSchemes}
          onToggleSave={handleToggleSave}
        />
      )}

      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-white">{tr('elig_title')}</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{tr('elig_sub')}</p>
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-full">
          <IndianRupee size={10} />
          <GraduationCap size={10} />
          {tr('elig_focus')}
        </div>
      </div>

      {/* Form */}
      <div className="border border-white/8 rounded-lg p-4 sm:p-6 bg-white/[0.02]">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={15} className="text-purple-400" />
          <span className="text-sm font-medium text-white">{tr('elig_personal')}</span>
          {user && (
            <span className="ml-auto text-xs text-blue-300 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
              {tr('elig_autofill')}
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-2 gap-3">
          {fields.map(f => (
            <div key={f.key}>
              <label className="text-xs text-slate-400 mb-1.5 block">{f.label}</label>
              <input
                type={f.type} placeholder={f.placeholder} value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                className="w-full bg-white/5 border border-white/8 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/50 focus:bg-blue-500/5 transition-all"
              />
            </div>
          ))}
        </div>
        <button onClick={handleCheck} disabled={loading}
          className="mt-4 btn-primary text-white text-sm px-5 py-2.5 rounded-xl font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50">
          {loading
            ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {tr('elig_analyzing')}</>
            : <><Sparkles size={14} /> {tr('elig_check')}</>}
        </button>
        {error && (
          <div className="mt-3 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-xs">{error}</div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4 fade-in-up">
          {/* Summary banner */}
          <div className={`rounded-2xl p-4 border ${result.count > 0 ? 'bg-blue-500/10 border-blue-500/20' : 'bg-amber-500/10 border-amber-500/20'}`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 btn-primary rounded-2xl flex items-center justify-center flex-shrink-0">
                <Star size={18} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                {result.count > 0 ? (
                  <>
                    <p className="text-white font-semibold text-sm sm:text-base leading-tight">
                      {tr('elig_qualify')} {result.count} {result.count === 1 ? tr('elig_scheme_s') : tr('elig_scheme_p')}
                    </p>
                    <p className="text-blue-300 text-xs mt-0.5">{tr('elig_based')}</p>
                  </>
                ) : (
                  <>
                    <p className="text-white font-semibold text-sm leading-tight">{tr('elig_nomatch')}</p>
                    <p className="text-amber-300 text-xs mt-0.5">{tr('elig_adjust')}</p>
                  </>
                )}
              </div>
              {result.context?.docs_uploaded > 0 && (
                <div className="text-right flex-shrink-0">
                  <p className="text-[10px] text-slate-400">{tr('elig_docs_considered')}</p>
                  <p className="text-blue-300 font-semibold text-xs">{result.context.docs_uploaded} {tr('elig_uploaded')}</p>
                </div>
              )}
            </div>
          </div>

          {/* Search + Filter */}
          {result.count > 0 && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search schemesâ€¦"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full bg-white/5 border border-white/8 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/50 transition-all"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Filter size={11} className="text-slate-500 flex-shrink-0" />
                {['all', ...availableCategories].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setActiveFilter(cat)}
                    className={`text-xs px-3 py-1.5 rounded-full capitalize transition-all cursor-pointer ${
                      activeFilter === cat
                        ? 'btn-primary text-white'
                        : 'bg-white/5 border border-white/8 text-slate-400 hover:text-slate-200'
                    }`}>
                    {cat === 'all' ? `All (${result.count})` : cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500 px-0.5">{tr('elig_click_hint')}</p>

          {/* Scheme Cards */}
          <div className="space-y-2.5">
            {displayedSchemes.length === 0 && search && (
              <div className="glass rounded-2xl p-6 text-center text-slate-500 text-sm">
                No schemes match "<span className="text-slate-300">{search}</span>"
              </div>
            )}
            {displayedSchemes.map((scheme, i) => {
              const Icon    = schemeIcons[scheme.category] || Users
              const colors  = categoryColors[scheme.category] || categoryColors.welfare
              const isSaved = savedSchemes.includes(scheme.name)
              return (
                <div key={i} className="w-full glass rounded-2xl p-3 sm:p-4 card-hover scheme-card flex items-center gap-3 text-left group fade-in-up" style={{ animationDelay: `${i * 0.05}s` }}>
                  <button onClick={() => setSelected(scheme)} className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                    <div className={`w-9 h-9 ${colors.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                      <Icon size={16} className={colors.text} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium truncate">{scheme.name}</p>
                      <p className="text-slate-500 text-xs mt-0.5 truncate">{scheme.benefit}</p>
                      {scheme.ready_docs?.length > 0 && (
                        <p className="text-emerald-400 text-[10px] mt-0.5">
                          <CheckCircle size={9} className="inline mr-0.5" />
                          {scheme.ready_docs.length} {tr('modal_ready')}
                          {scheme.missing_docs?.length > 0 && <span className="text-amber-400 ml-1.5">Â· {scheme.missing_docs.length} {tr('modal_missing')}</span>}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0 mr-1">
                      <div className="text-emerald-400 text-sm font-bold">{scheme.match}%</div>
                      <div className="text-[10px] text-slate-600">{tr('modal_match')}</div>
                    </div>
                  </button>
                  <button
                    onClick={() => handleToggleSave(scheme)}
                    disabled={saveLoading === scheme.name}
                    title={isSaved ? 'Remove bookmark' : 'Bookmark'}
                    className={`p-1.5 rounded-lg transition-all cursor-pointer flex-shrink-0 ${
                      isSaved ? 'text-amber-400 bg-amber-500/15' : 'text-slate-600 hover:text-amber-400 hover:bg-amber-500/10'
                    } ${saveLoading === scheme.name ? 'opacity-50' : ''}`}>
                    {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                  </button>
                  <button onClick={() => setSelected(scheme)} className="cursor-pointer flex-shrink-0">
                    <ChevronRight size={15} className="text-slate-500 group-hover:text-blue-400 transition-colors" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

