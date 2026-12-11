import React, { createContext, useContext, useState } from 'react'

export type AppLanguage = 'hi' | 'en'

interface LanguageContextType {
  lang: AppLanguage
  setLang: (lang: AppLanguage) => void
  toggleLang: () => void
  t: (en: string, hi: string) => string
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('kisanconnect_lang')
    return saved === 'en' ? 'en' : 'hi'
  })

  const setLang = (next: AppLanguage) => {
    setLangState(next)
    localStorage.setItem('kisanconnect_lang', next)
  }

  const toggleLang = () => setLang(lang === 'hi' ? 'en' : 'hi')

  const t = (en: string, hi: string) => (lang === 'hi' ? hi : en)

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
