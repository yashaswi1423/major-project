import { useState, useEffect } from 'react'
import {
  Bookmark, BookmarkX, ExternalLink, Users, ChevronRight
} from 'lucide-react'
import { apiFetch } from '../api'
import SchemeDetailModal from './SchemeDetailModal'
import { schemeIcons, categoryColors } from './schemeStyles'

export default function SavedSchemes({ user }) {
  const [saved,    setSaved]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [selected, setSelected] = useState(null)
  const [error,    setError]    = useState('')

  useEffect(() => {
    apiFetch('/api/saved-schemes')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSaved(data) })
      .catch(() => setError('Could not load saved schemes. Is the backend running?'))
      .finally(() => setLoading(false))
  }, [user?.user_id])

  const handleUnsave = async (schemeName, e) => {
    e.stopPropagation()
    try {
      const res = await apiFetch(`/api/saved-schemes/${encodeURIComponent(schemeName)}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setSaved(prev => prev.filter(s => s.scheme_name !== schemeName))
    } catch {
      setError('Could not remove the bookmark. Try again.')
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {selected && <SchemeDetailModal scheme={selected} onClose={() => setSelected(null)} />}

      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-white">Saved Schemes</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Schemes you bookmarked from Explore Schemes or the Eligibility Checker</p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded px-4 py-3 text-red-400 text-xs">{error}</div>
      )}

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
            Browse Explore Schemes or run an eligibility check, then bookmark schemes you want to track here.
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
                key={s.id || i}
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
