import { useState, useEffect, useMemo } from 'react'
import {
  Search, Bookmark, BookmarkCheck, Users, GitCompare, X, Sparkles, Loader2,
  ExternalLink, Phone, CheckSquare, Square, SlidersHorizontal, UserCheck
} from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'
import { apiFetch, apiJson } from '../api'
import MessageText from './MessageText'
import SchemeDetailModal from './SchemeDetailModal'
import { schemeIcons, categoryColors } from './schemeStyles'

const MAX_COMPARE = 3

function formatIncome(value) {
  if (!value) return '—'
  if (value >= 100000) return `₹${(value / 100000).toLocaleString('en-IN', { maximumFractionDigits: 1 })} lakh`
  return `₹${value.toLocaleString('en-IN')}`
}

function ageFromDob(dob) {
  if (!dob) return null
  const [y, m, d] = String(dob).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  const today = new Date()
  let age = today.getFullYear() - y
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--
  return age > 0 && age < 120 ? age : null
}

function normCategory(c) {
  return String(c || '').toLowerCase() === 'general' ? 'General' : String(c || '').toUpperCase()
}

// Does this scheme fit what we know from the profile? (age + social category)
function profileFit(scheme, age, category) {
  if (age == null) return null
  if (age < scheme.min_age || age > scheme.max_age) return false
  if (category && !(scheme.categories || []).map(normCategory).includes(normCategory(category))) return false
  return true
}

// ── Compare modal: side-by-side from data + optional AI summary ──────────────
function CompareModal({ schemes, onClose, onRemove }) {
  const { lang } = useLang()
  const [summary, setSummary] = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function fetchSummary() {
    setLoading(true); setError(''); setSummary('')
    try {
      const res  = await apiJson('/api/scheme/compare', 'POST', { scheme_names: schemes.map(s => s.name), lang })
      const data = await res.json()
      if (data.comparison) setSummary(data.comparison)
      else setError(data.error || 'Could not compare right now.')
    } catch {
      setError('Could not connect to backend.')
    }
    setLoading(false)
  }

  const rows = [
    ['Benefit',          s => <span className="text-slate-200">{s.benefit}</span>],
    ['Category',         s => <span className="capitalize">{s.category}</span>],
    ['Age range',        s => `${s.min_age} – ${s.max_age} years`],
    ['Family income',    s => `Up to ${formatIncome(s.max_income)} / year`],
    ['Who can apply',    s => (s.categories || []).join(', ') + (s.gender ? ` · ${s.gender} only` : '')],
    ['Key documents',    s => (
      <ul className="space-y-0.5">{(s.required_docs || []).slice(0, 5).map(d => <li key={d}>• {d}</li>)}</ul>
    )],
    ['Apply at',         s => s.portal
      ? <a href={s.portal} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline break-all">{s.portal.replace(/^https?:\/\//, '')}</a>
      : '—'],
    ['Helpline',         s => s.helpline || '—'],
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Compare schemes">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto border border-white/10 rounded-lg shadow-2xl fade-in-scale bg-[#0D1117]"
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/8 bg-[#0D1117]">
          <div className="flex items-center gap-2">
            <GitCompare size={16} className="text-blue-400" />
            <h2 className="text-white font-semibold text-sm">Compare {schemes.length} schemes</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="w-32 p-3 text-left text-slate-500 font-medium align-bottom">Feature</th>
                {schemes.map(s => {
                  const Icon   = schemeIcons[s.category] || Users
                  const colors = categoryColors[s.category] || categoryColors.welfare
                  return (
                    <th key={s.name} className="p-3 text-left align-top border-l border-white/5">
                      <div className="flex items-start gap-2">
                        <div className={`w-7 h-7 ${colors.bg} rounded flex items-center justify-center flex-shrink-0`}>
                          <Icon size={13} className={colors.text} />
                        </div>
                        <span className="text-white font-semibold leading-snug flex-1">{s.name}</span>
                        <button
                          onClick={() => onRemove(s.name)}
                          className="text-slate-600 hover:text-red-400 cursor-pointer flex-shrink-0"
                          aria-label={`Remove ${s.name} from comparison`}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, render]) => (
                <tr key={label} className="border-t border-white/5">
                  <td className="p-3 text-slate-500 font-medium align-top">{label}</td>
                  {schemes.map(s => (
                    <td key={s.name} className="p-3 text-slate-400 align-top border-l border-white/5 leading-relaxed">{render(s)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="m-5 border border-blue-500/20 rounded-lg overflow-hidden">
          <div className="bg-blue-500/8 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-sm font-medium text-white flex items-center gap-1.5">
                <Sparkles size={13} className="text-blue-400" /> AI recommendation
              </span>
              <span className="text-xs text-slate-500">Which scheme suits you, explained in your language</span>
            </div>
            {!summary && !loading && (
              <button onClick={fetchSummary} className="btn-primary text-white text-xs px-3 py-1.5 rounded cursor-pointer flex-shrink-0">
                Generate
              </button>
            )}
          </div>
          {loading && (
            <div className="px-4 py-6 flex items-center justify-center gap-2 text-slate-400 text-sm">
              <Loader2 size={15} className="animate-spin text-blue-400" /> Comparing…
            </div>
          )}
          {error && <div className="px-4 py-3 text-xs text-red-400 bg-red-500/10">{error}</div>}
          {summary && <div className="px-4 py-4 text-slate-300 text-xs leading-relaxed"><MessageText text={summary} /></div>}
        </div>
      </div>
    </div>
  )
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ExploreSchemes({ user }) {
  const { tr } = useLang()
  const [schemes,     setSchemes]     = useState([])
  const [savedNames,  setSavedNames]  = useState([])
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')
  const [query,       setQuery]       = useState('')
  const [category,    setCategory]    = useState('all')
  const [onlyFit,     setOnlyFit]     = useState(false)
  const [sort,        setSort]        = useState('name')
  const [selected,    setSelected]    = useState(null)
  const [compare,     setCompare]     = useState([])
  const [showCompare, setShowCompare] = useState(false)

  const age = ageFromDob(user?.dob)

  useEffect(() => {
    Promise.all([
      apiFetch('/api/schemes').then(r => r.json()),
      apiFetch('/api/saved-schemes').then(r => r.json()).catch(() => []),
    ])
      .then(([all, saved]) => {
        if (Array.isArray(all)) setSchemes(all)
        if (Array.isArray(saved)) setSavedNames(saved.map(s => s.scheme_name))
      })
      .catch(() => setError('Could not load schemes. Is the backend running?'))
      .finally(() => setLoading(false))
  }, [user?.user_id])

  const counts = useMemo(() => {
    const c = { all: schemes.length }
    for (const s of schemes) c[s.category] = (c[s.category] || 0) + 1
    return c
  }, [schemes])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = schemes.filter(s => {
      if (category !== 'all' && s.category !== category) return false
      if (onlyFit && profileFit(s, age, user?.category) !== true) return false
      if (!q) return true
      const hay = [s.name, s.benefit, s.description, s.category, ...(s.eligibility_criteria || [])]
        .join(' ').toLowerCase()
      return q.split(/\s+/).every(word => hay.includes(word))
    })
    const sorters = {
      name:   (a, b) => a.name.localeCompare(b.name),
      income: (a, b) => b.max_income - a.max_income,
      age:    (a, b) => (b.max_age - b.min_age) - (a.max_age - a.min_age),
    }
    return [...list].sort(sorters[sort])
  }, [schemes, query, category, onlyFit, sort, age, user?.category])

  async function toggleSave(scheme) {
    const isSaved = savedNames.includes(scheme.name)
    try {
      const res = isSaved
        ? await apiFetch(`/api/saved-schemes/${encodeURIComponent(scheme.name)}`, { method: 'DELETE' })
        : await apiJson('/api/saved-schemes', 'POST', { scheme })
      if (!res.ok) throw new Error()
      setSavedNames(prev => isSaved ? prev.filter(n => n !== scheme.name) : [...prev, scheme.name])
    } catch {
      setError('Could not update the bookmark. Try again.')
    }
  }

  function toggleCompare(name) {
    setCompare(prev => prev.includes(name)
      ? prev.filter(n => n !== name)
      : prev.length >= MAX_COMPARE ? prev : [...prev, name])
  }

  const compareSchemes = compare.map(n => schemes.find(s => s.name === n)).filter(Boolean)

  function removeFromCompare(name) {
    const next = compare.filter(n => n !== name)
    setCompare(next)
    if (next.length < 2) setShowCompare(false)
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 pb-24">
      {selected && (
        <SchemeDetailModal
          scheme={selected}
          onClose={() => setSelected(null)}
          saved={savedNames.includes(selected.name)}
          onToggleSave={toggleSave}
        />
      )}
      {showCompare && compareSchemes.length >= 2 && (
        <CompareModal schemes={compareSchemes} onClose={() => setShowCompare(false)} onRemove={removeFromCompare} />
      )}

      <div>
        <h1 className="text-lg sm:text-xl font-semibold text-white">{tr('nav_explore')}</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Browse all {schemes.length || 23} schemes, open details, bookmark, and compare up to {MAX_COMPARE} side by side.
        </p>
      </div>

      {/* Search + sort */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by name, benefit or eligibility (e.g. girls, loan, SC, pension)"
            aria-label="Search schemes"
            className="w-full bg-white/5 border border-white/8 rounded pl-9 pr-9 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/50 transition-all"
          />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer" aria-label="Clear search">
              <X size={13} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-slate-500 hidden sm:block" />
          <select
            value={sort}
            onChange={e => setSort(e.target.value)}
            aria-label="Sort schemes"
            className="bg-white/5 border border-white/8 rounded px-3 py-2.5 text-sm text-slate-300 outline-none focus:border-blue-500/50 cursor-pointer"
          >
            <option value="name"   className="bg-[#0D1117]">Sort: A – Z</option>
            <option value="income" className="bg-[#0D1117]">Sort: Highest income limit</option>
            <option value="age"    className="bg-[#0D1117]">Sort: Widest age range</option>
          </select>
        </div>
      </div>

      {/* Category chips + profile filter */}
      <div className="flex flex-wrap items-center gap-2">
        {['all', ...Object.keys(counts).filter(k => k !== 'all').sort()].map(cat => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`text-xs px-3 py-1.5 rounded border capitalize transition-colors cursor-pointer ${
              category === cat
                ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                : 'border-white/8 text-slate-400 hover:text-white hover:border-white/15'
            }`}
          >
            {cat === 'all' ? 'All' : cat} <span className="text-slate-500 ml-1">{counts[cat] || 0}</span>
          </button>
        ))}
        <button
          onClick={() => setOnlyFit(v => !v)}
          disabled={age == null}
          title={age == null ? 'Add your date of birth in Profile to use this filter' : 'Show schemes matching your age and category'}
          className={`text-xs px-3 py-1.5 rounded border flex items-center gap-1.5 transition-colors ${
            age == null ? 'border-white/5 text-slate-600 cursor-not-allowed'
              : onlyFit ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 cursor-pointer'
              : 'border-white/8 text-slate-400 hover:text-white cursor-pointer'
          }`}
        >
          <UserCheck size={12} /> Fits my profile{age != null ? ` (age ${age}${user?.category ? `, ${user.category}` : ''})` : ''}
        </button>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded px-4 py-3 text-red-400 text-xs">{error}</div>}

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="border border-white/8 rounded-lg h-36 shimmer bg-white/[0.02]" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="border border-white/8 rounded-lg p-10 text-center bg-white/[0.02]">
          <Search size={26} className="text-slate-600 mx-auto mb-3" />
          <p className="text-white text-sm font-medium">No schemes match</p>
          <p className="text-slate-500 text-xs mt-1">Try another word, or clear the filters.</p>
        </div>
      ) : (
        <>
          <p className="text-slate-600 text-[11px]">Showing {visible.length} of {schemes.length}</p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {visible.map((s, i) => {
              const Icon      = schemeIcons[s.category] || Users
              const colors    = categoryColors[s.category] || categoryColors.welfare
              const isSaved   = savedNames.includes(s.name)
              const inCompare = compare.includes(s.name)
              const fit       = profileFit(s, age, user?.category)
              return (
                <div
                  key={s.name}
                  onClick={() => setSelected(s)}
                  className={`border rounded-lg p-4 card-hover scheme-card cursor-pointer bg-white/[0.02] flex flex-col gap-2 fade-in-up ${
                    inCompare ? 'border-blue-500/40' : 'border-white/8'
                  }`}
                  style={{ animationDelay: `${Math.min(i, 12) * 0.03}s` }}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 ${colors.bg} rounded flex items-center justify-center flex-shrink-0`}>
                      <Icon size={14} className={colors.text} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-sm font-medium leading-snug">{s.name}</p>
                      <p className={`text-[10px] mt-0.5 capitalize ${colors.text}`}>{s.category}</p>
                    </div>
                    <button
                      onClick={e => { e.stopPropagation(); toggleSave(s) }}
                      className={`p-1 rounded cursor-pointer flex-shrink-0 ${isSaved ? 'text-blue-400' : 'text-slate-600 hover:text-white'}`}
                      aria-label={isSaved ? `Remove bookmark for ${s.name}` : `Save ${s.name}`}
                      title={isSaved ? 'Saved' : 'Save'}
                    >
                      {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                    </button>
                  </div>
                  <p className="text-slate-400 text-xs leading-relaxed line-clamp-2">{s.benefit}</p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                    <span className="px-1.5 py-0.5 rounded bg-white/5">Age {s.min_age}–{s.max_age}</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/5">Income ≤ {formatIncome(s.max_income)}</span>
                    {s.gender && <span className="px-1.5 py-0.5 rounded bg-white/5">{s.gender} only</span>}
                    {fit === true && <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Fits your profile</span>}
                  </div>
                  <div className="mt-auto pt-1 flex items-center justify-between gap-2">
                    <button
                      onClick={e => { e.stopPropagation(); toggleCompare(s.name) }}
                      disabled={!inCompare && compare.length >= MAX_COMPARE}
                      className={`text-[11px] flex items-center gap-1.5 ${
                        inCompare ? 'text-blue-300 cursor-pointer'
                          : compare.length >= MAX_COMPARE ? 'text-slate-700 cursor-not-allowed'
                          : 'text-slate-500 hover:text-white cursor-pointer'
                      }`}
                    >
                      {inCompare ? <CheckSquare size={12} /> : <Square size={12} />} Compare
                    </button>
                    <div className="flex items-center gap-2 text-slate-600">
                      {s.helpline && <Phone size={11} aria-label="Helpline available" />}
                      {s.portal && (
                        <a
                          href={s.portal}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          className="hover:text-blue-400"
                          aria-label={`Open ${s.name} portal`}
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Compare tray */}
      {compare.length > 0 && (
        <div className="fixed bottom-4 left-1/2 md:left-[calc(50%+8rem)] -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-xl border border-blue-500/30 bg-[#0D1117]/95 backdrop-blur rounded-lg shadow-2xl px-4 py-3 flex items-center gap-3 fade-in-up">
          <GitCompare size={15} className="text-blue-400 flex-shrink-0" />
          <p className="text-xs text-slate-300 flex-1 min-w-0 truncate">
            {compare.length}/{MAX_COMPARE} selected{compare.length < 2 ? ' — pick at least 2' : ''}
          </p>
          <button onClick={() => setCompare([])} className="text-xs text-slate-500 hover:text-white cursor-pointer">Clear</button>
          <button
            onClick={() => setShowCompare(true)}
            disabled={compare.length < 2}
            className={`text-xs px-3 py-1.5 rounded text-white ${compare.length < 2 ? 'bg-white/10 text-slate-500 cursor-not-allowed' : 'btn-primary cursor-pointer'}`}
          >
            Compare now
          </button>
        </div>
      )}
    </div>
  )
}
