import { useState, useEffect } from 'react'
import {
  ExternalLink, Phone, Users, X, CheckCircle, AlertCircle, FileText, ListChecks,
  BookOpen, Loader2, ArrowRight, Bookmark, BookmarkCheck
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'
import { apiJson } from '../api'
import MessageText from './MessageText'
import { schemeIcons, categoryColors } from './schemeStyles'

// Full scheme details + AI application guide. Optional bookmark toggle.
export default function SchemeDetailModal({ scheme, onClose, saved, onToggleSave }) {
  const { tr, lang } = useLang()
  const [guideLoading, setGuideLoading] = useState(false)
  const [guide,        setGuide]        = useState('')
  const [guideError,   setGuideError]   = useState('')

  // Close on Escape
  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!scheme) return null
  const Icon   = schemeIcons[scheme.category] || Users
  const colors = categoryColors[scheme.category] || categoryColors.welfare

  async function fetchGuide() {
    setGuideLoading(true)
    setGuideError('')
    setGuide('')
    try {
      const res  = await apiJson('/api/scheme/apply-guide', 'POST', { scheme_name: scheme.name, lang })
      const data = await res.json()
      if (data.guide) setGuide(data.guide)
      else setGuideError(data.error || 'Could not generate guide. Try again.')
    } catch {
      setGuideError('Could not connect to backend.')
    }
    setGuideLoading(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={scheme.name}>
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
            {onToggleSave && (
              <button
                onClick={() => onToggleSave(scheme)}
                className={`cursor-pointer flex-shrink-0 ${saved ? 'text-blue-400' : 'text-slate-400 hover:text-white'}`}
                aria-label={saved ? 'Remove bookmark' : 'Save scheme'}
                title={saved ? 'Saved' : 'Save scheme'}
              >
                {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
              </button>
            )}
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer flex-shrink-0" aria-label="Close">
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
            <div className="bg-blue-500/8 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-sm font-medium text-white block">AI Application Guide</span>
                <span className="text-xs text-slate-500">Based on your profile and documents</span>
              </div>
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
              <div className="px-4 py-4 text-slate-300 text-xs leading-relaxed"><MessageText text={guide} /></div>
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
