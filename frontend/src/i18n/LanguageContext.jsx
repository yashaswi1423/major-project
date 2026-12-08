import { createContext, useContext, useState } from 'react'
import t, { LANGUAGES } from './translations'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem('civicai_lang') || 'en'
  )

  function changeLang(code) {
    setLang(code)
    localStorage.setItem('civicai_lang', code)
  }

  // tr(key) returns the translated string for the active language,
  // falling back to English if the key is missing.
  function tr(key) {
    return (t[lang] && t[lang][key]) || t['en'][key] || key
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang: changeLang, tr, LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hook lives with its provider
export function useLang() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider')
  return ctx
}
