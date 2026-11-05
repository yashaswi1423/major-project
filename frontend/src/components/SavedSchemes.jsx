import { useState, useEffect } from 'react'
import {
  Bookmark, BookmarkX, ExternalLink, Phone, Users, Home,
  GraduationCap, Briefcase, Heart, Wheat, Shield, IndianRupee,
  ChevronRight, X, CheckCircle, AlertCircle, FileText,
  ListChecks, BookOpen, Loader2, ArrowRight
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

const schemeIcons = {
  housing:     Home,
  education:   GraduationCap,
  employment:  Briefcase,
  health:      Heart,
  agriculture: Wheat,
  pension:     Users,
  insurance:   Shield,
  welfare:     IndianRupee,
}

// Category accent colours — education uses teal not purple
const categoryColors = {
  housing:     { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-500/20'    },
  education:   { bg: 'bg-teal-500/10',    text: 'text-teal-400',    border: 'border-teal-500/20'    },
  employment:  { bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/20'   },
  health:      { bg: 'bg-rose-500/10',    text: 'text-rose-400',    border: 'border-rose-500/20'    },
  agriculture: { bg: 'bg-green-500/10',   text: 'text-green-400',   border: 'border-green-500/20'   },
  pension:     { bg: 'bg-cyan-500/10',    text: 'text-cyan-400',    border: 'border-cyan-500/20'    },
  insurance:   { bg: 'bg-slate-500/10',   text: 'text-slate-400',   border: 'border-slate-500/20'   },
  welfare:     { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
}

function SchemeDetailModal({ scheme, onClose, user }) {
  const { tr, lang } = useLang()
  const [guideLoading, setGuideLoading] = useState(false)
  const [guide,        setGuide]        = useState('')
  const [guideError,   setGuideError]   = useState('')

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
        body: JSON.stringify({ scheme_name: scheme.name, user_id: user?.user_id || 'default_user', lang }),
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
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-white/10 rounded-lg shadow-2xl fade-in-scale bg-[#0D1117]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal header */}
        <div className={`p-5 border-b border-white/8 ${colors.bg} rounded-t-lg`}>
          <div className="flex items-start gap-4">
            <div className={`w-10 h-10 ${colors.bg} border ${colors.border} rounded flex items-center justify-center flex-shrink-0`}>
              <Icon size={18} className={colors.text} />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-bold text-white leading-tight">{scheme.name}</h2>
              <p className={`text-sm font-medium ${colors.text} mt-0.5`}>{scheme.benefit}</p>
              <span className={`inline-block mt-1.5 text-xs px-2 py-0.5 rounded ${colors.bg} ${colors.text} border ${colors.border} capitalize`}>
                {scheme.category}
              </span>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer flex-shrink-0">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <p className="text-slate-300 text-sm leading-relaxed">{scheme.description}</p>

          {scheme.eligibility_criteria?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <ListChecks size={14} className="text-blue-400" /> {tr('modal_eligibility')}
              </h3>
              <div className="space-y-1.5">
                {scheme.eligibility_criteria.map((c, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle size={12} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                    <p className="text-slate-400 text-xs leading-relaxed">{c}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {scheme.required_docs?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <FileText size={14} className="text-slate-400" /> {tr('modal_docs')}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {scheme.required_docs.map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 rounded text-xs bg-white/5 border border-white/8 text-slate-300">
                    <AlertCircle size={10} className="text-amber-400 flex-shrink-0" /> {doc}
                  </div>
                ))}
              </div>
            </div>
          )}

          {scheme.how_to_apply?.length > 0 && (
            <div>
              <h3 className="text-white text-sm font-semibold flex items-center gap-2 mb-3">
                <BookOpen size={14} className="text-amber-400" /> {tr('modal_apply')}
              </h3>
              <div className="space-y-2">
                {scheme.how_to_apply.map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-blue-500/15 text-blue-300 text-xs flex items-center justify-center flex-shrink-0 font-semibold mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-slate-400 text-xs leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI guide section — blue only, no purple */}
          <div className="border border-blue-500/20 rounded-lg overflow-hidden">
            <div className="bg-blue-500/8 px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-medium text-white">AI Application Guide</span>
              <span className="text-xs text-slate-500">Based on your profile and documents</span>
              {!guide && !guideLoading && (
                <button
                  onClick={fetchGuide}
                  className="btn-primary text-white text-xs px-3 py-1.5 rounded cursor-pointer flex items-center gap-1.5 ml-3"
                >
                  <ArrowRight size={11} /> Generate
                </button>
              )}
            </div>
            {guideLoading && (
              <div className="px-4 py-6 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <Loader2 size={15} className="animate-spin text-blue-400" />
                Generating…
              </div>
            )}
            {guideError && (
              <div className="px-4 py-3 text-xs text-red-400 bg-red-500/10">{guideError}</div>
            )}
            {guide && (
              <div className="px-4 py-4 text-slate-300 text-xs leading-relaxed whitespace-pre-wrap">{guide}</div>
            )}
          </div>

          {/* Footer links */}
          <div className="flex gap-3 pt-1">
            {scheme.portal && (
              <a
                href={scheme.portal}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 btn-primary text-white text-xs py-2.5 rounded font-medium flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink size={12} /> {tr('modal_apply_btn')}
              </a>
            )}
            {scheme.helpline && (
              <div className="flex items-center gap-2 border border-white/8 px-4 py-2.5 rounded text-xs text-slate-300 bg-white/[0.02]">
                <Phone size={12} className="text-emerald-400" />
                {tr('modal_helpline')}: <span className="text-white font-medium ml-1">{scheme.helpline}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SavedSchemes({ user }) {
  const [saved,    setSaved]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [selected, setSelected] = useState(null)

  const uid = user?.user_id || 'default_user'

  useEffect(() => {
    setLoading(true)
    fetch(`/api/saved-schemes?user_id=${uid}`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSaved(data) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleUnsave = async (schemeName, e) => {
    e.stopPropagation()
    await fetch(`/api/saved-schemes/${encodeURIComponent(schemeName)}?user_id=${uid}`, { method: 'DELETE' })
    setSaved(prev => prev.filter(s => s.scheme_name !== schemeName))
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {selected && <SchemeDetailModal scheme={selected} onClose={() => setSelected(null)} user={user} />}

      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-white">Saved Schemes</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Schemes you bookmarked from the Eligibility Checker</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="border border-white/8 rounded-lg h-20 shimmer bg-white/[0.02]" />
          ))}
        </div>
      ) : saved.length === 0 ? (
        <div className="border border-white/8 rounded-lg p-10 text-center bg-white/[0.02]">
          <Bookmark size={28} className="text-slate-600 mx-auto mb-3" />
          <p className="text-white text-sm font-medium">No saved schemes</p>
          <p className="text-slate-500 text-xs mt-1">
            Run an eligibility check, then bookmark schemes you want to track here.
          </p>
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
                className="border border-white/8 rounded-lg p-3 sm:p-4 card-hover scheme-card flex items-center gap-3 cursor-pointer group bg-white/[0.02] fade-in-up"
                style={{ animationDelay: `${i * 0.04}s` }}
              >
                <div className={`w-8 h-8 ${colors.bg} rounded flex items-center justify-center flex-shrink-0`}>
                  <Icon size={14} className={colors.text} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium truncate">{scheme.name || s.scheme_name}</p>
                  <p className="text-slate-500 text-xs mt-0.5 truncate">{scheme.benefit || '—'}</p>
                  <p className="text-slate-600 text-[10px] mt-0.5 capitalize">{scheme.category || ''}</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {scheme.portal && (
                    <a
                      href={scheme.portal}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="p-1.5 rounded text-slate-500 hover:text-blue-400 hover:bg-blue-500/8 transition-colors cursor-pointer"
                    >
                      <ExternalLink size={12} />
                    </a>
                  )}
                  <button
                    onClick={e => handleUnsave(s.scheme_name, e)}
                    title="Remove bookmark"
                    className="p-1.5 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/8 transition-colors cursor-pointer"
                  >
                    <BookmarkX size={13} />
                  </button>
                  <ChevronRight size={14} className="text-slate-600 group-hover:text-blue-400 transition-colors" />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
