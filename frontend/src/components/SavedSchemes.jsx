import { useState, useEffect } from 'react'
import {
  Bookmark, BookmarkX, ExternalLink, Phone, Users, Home,
  GraduationCap, Briefcase, Heart, Wheat, Shield, IndianRupee,
  ChevronRight, Sparkles, X, CheckCircle, AlertCircle,
  FileText, ListChecks, BookOpen, Loader2, ArrowRight
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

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

function SchemeDetailModal({ scheme, onClose, user }) {
  const { tr, lang } = useLang()
  const [guideLoading, setGuideLoading] = useState(false)
  const [guide, setGuide]               = useState('')
  const [guideError, setGuideError]     = useState('')

  if (!scheme) return null
  const Icon   = schemeIcons[scheme.category] || Users
  const colors = categoryColors[scheme.category] || categoryColors.welfare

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
    } catch { setGuideError('Could not connect to backend.') }
    setGuideLoading(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto glass rounded-2xl border border-white/10 shadow-2xl fade-in-scale"
        onClick={e => e.stopPropagation()}>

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
              </div>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer mt-1">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-slate-300 text-sm leading-relaxed">{scheme.description}</p>

          {scheme.eligibility_criteria?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <ListChecks size={15} className="text-blue-400" /> {tr('modal_eligibility')}
              </h3>
              <div className="space-y-2">
                {scheme.eligibility_criteria.map((c, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle size={13} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                    <p className="text-slate-300 text-xs leading-relaxed">{c}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {scheme.required_docs?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <FileText size={15} className="text-purple-400" /> {tr('modal_docs')}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {scheme.required_docs.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs bg-white/5 border border-white/8 text-slate-300">
                    <AlertCircle size={11} className="text-amber-400 flex-shrink-0" /> {doc}
                  </div>
                ))}
              </div>
            </div>
          )}

          {scheme.how_to_apply?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <BookOpen size={15} className="text-amber-400" /> {tr('modal_apply')}
              </h3>
              <div className="space-y-2">
                {scheme.how_to_apply.map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 text-xs flex items-center justify-center flex-shrink-0 font-semibold mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-slate-300 text-xs leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Guide */}
          <div className="border border-purple-500/20 rounded-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-purple-400" />
                <span className="text-sm font-semibold text-white">AI Personalised Guide</span>
              </div>
              {!guide && !guideLoading && (
                <button onClick={fetchGuide}
                  className="flex items-center gap-1.5 btn-primary text-white text-xs px-3 py-1.5 rounded-lg cursor-pointer">
                  <ArrowRight size={12} /> Generate
                </button>
              )}
            </div>
            {guideLoading && (
              <div className="px-4 py-6 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <Loader2 size={16} className="animate-spin text-purple-400" />
                Generating your personalised guide…
              </div>
            )}
            {guideError && <div className="px-4 py-3 text-xs text-red-400 bg-red-500/10">{guideError}</div>}
            {guide && (
              <div className="px-4 py-4">
                <div className="text-slate-200 text-xs leading-relaxed whitespace-pre-wrap">{guide}</div>
              </div>
            )}
          </div>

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

export default function SavedSchemes({ user }) {
  const [saved, setSaved]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [selected, setSelected] = useState(null)

  const uid = user?.user_id || 'default_user'

  const fetchSaved = async () => {
    setLoading(true)
    try {
      const res  = await fetch(`/api/saved-schemes?user_id=${uid}`)
      const data = await res.json()
      if (Array.isArray(data)) setSaved(data)
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { fetchSaved() }, [])

  const handleUnsave = async (schemeName, e) => {
    e.stopPropagation()
    await fetch(`/api/saved-schemes/${encodeURIComponent(schemeName)}?user_id=${uid}`, { method: 'DELETE' })
    setSaved(prev => prev.filter(s => s.scheme_name !== schemeName))
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {selected && (
        <SchemeDetailModal scheme={selected} onClose={() => setSelected(null)} user={user} />
      )}

      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-white flex items-center gap-2">
          <Bookmark size={18} className="text-amber-400" /> Saved Schemes
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Your bookmarked government schemes</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="glass rounded-2xl h-20 shimmer" />)}
        </div>
      ) : saved.length === 0 ? (
        <div className="glass rounded-2xl p-10 text-center">
          <Bookmark size={32} className="text-slate-700 mx-auto mb-3" />
          <p className="text-white text-sm font-medium">No saved schemes yet</p>
          <p className="text-slate-500 text-xs mt-1">Bookmark schemes from the Eligibility Checker to track them here</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {saved.map((s, i) => {
            let scheme = {}
            try { scheme = JSON.parse(s.scheme_data || '{}') } catch { scheme = { name: s.scheme_name } }
            const Icon   = schemeIcons[scheme.category] || Users
            const colors = categoryColors[scheme.category] || categoryColors.welfare
            return (
              <div
                key={i}
                onClick={() => setSelected(scheme)}
                className="glass rounded-2xl p-3 sm:p-4 card-hover scheme-card flex items-center gap-3 cursor-pointer group fade-in-up"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <div className={`w-9 h-9 ${colors.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                  <Icon size={16} className={colors.text} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">{scheme.name || s.scheme_name}</p>
                  <p className="text-slate-500 text-xs mt-0.5 truncate">{scheme.benefit || '—'}</p>
                  <p className="text-slate-600 text-[10px] mt-0.5 capitalize">{scheme.category || ''}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {scheme.portal && (
                    <a
                      href={scheme.portal}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 transition-all cursor-pointer"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                  <button
                    onClick={(e) => handleUnsave(s.scheme_name, e)}
                    title="Remove bookmark"
                    className="p-1.5 rounded-lg text-amber-400 hover:text-red-400 hover:bg-red-500/10 transition-all cursor-pointer"
                  >
                    <BookmarkX size={14} />
                  </button>
                  <ChevronRight size={15} className="text-slate-600 group-hover:text-blue-400 transition-colors" />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
