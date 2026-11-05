import { useState, useRef, useEffect } from 'react'
import { Globe, ChevronDown, Check } from 'lucide-react'
import { useLang } from '../i18n/LanguageContext'

export default function LanguageDropdown() {
  const { lang, setLang, LANGUAGES } = useLang()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  const current = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0]

  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 border border-white/8 bg-white/3 hover:bg-white/6 hover:border-white/14 px-3 py-1.5 rounded text-xs text-slate-300 hover:text-white transition-colors cursor-pointer select-none"
        aria-label="Select language"
        aria-expanded={open}
      >
        <Globe size={12} className="text-slate-400 flex-shrink-0" />
        <span className="hidden sm:inline">{current.nativeLabel}</span>
        <span className="sm:hidden">{current.code.toUpperCase()}</span>
        <ChevronDown size={11} className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-40 border border-white/10 rounded shadow-xl z-50 overflow-hidden fade-in-up bg-[#0D1117]">
          {LANGUAGES.map(l => (
            <button
              key={l.code}
              onClick={() => { setLang(l.code); setOpen(false) }}
              className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors cursor-pointer
                ${lang === l.code
                  ? 'bg-blue-500/12 text-blue-300'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}
            >
              <div className="flex flex-col items-start">
                <span className="font-medium text-sm">{l.nativeLabel}</span>
                <span className="text-xs text-slate-500">{l.label}</span>
              </div>
              {lang === l.code && <Check size={12} className="text-blue-400 flex-shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
