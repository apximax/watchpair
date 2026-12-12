import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import {
  applyLanguage,
  MESSAGES,
  parseLanguage,
  saveLanguage,
  translate,
  DEFAULT_LANGUAGE,
  type Language,
  type MessageKey,
  type Params,
} from './i18n'

export type Translate = (key: MessageKey, params?: Params) => string

interface I18n {
  language: Language
  setLanguage: (language: Language) => void
  t: Translate
}

const I18nContext = createContext<I18n | null>(null)

/** Provides the current language; main.tsx has already set `<html lang>` from storage. */
export function I18nProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [language, setState] = useState<Language>(
    () => parseLanguage(document.documentElement.lang) ?? DEFAULT_LANGUAGE,
  )

  const setLanguage = useCallback((next: Language) => {
    applyLanguage(document.documentElement, next)
    saveLanguage(localStorage, next)
    setState(next)
  }, [])

  const value = useMemo<I18n>(
    () => ({
      language,
      setLanguage,
      t: (key, params) => translate(MESSAGES, language, key, params),
    }),
    [language, setLanguage],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

/** The translate function and the current language. All UI text goes through `t`. */
export function useT(): I18n {
  const i18n = useContext(I18nContext)
  if (!i18n) throw new Error('useT() outside of <I18nProvider>')
  return i18n
}
