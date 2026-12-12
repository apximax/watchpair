import en from './locales/en.json'
import uk from './locales/uk.json'

/** UI languages. English is the source and the fallback. */
export const LANGUAGES = ['en', 'uk'] as const
export type Language = (typeof LANGUAGES)[number]
export const DEFAULT_LANGUAGE: Language = 'en'

export type MessageKey = keyof typeof en
/** A message: plain text, or plural forms chosen by Intl.PluralRules. */
export type Message = string | Partial<Record<Intl.LDMLPluralRule, string>>
export type Messages = Record<MessageKey, Message>
export type Params = Record<string, string | number>

export const MESSAGES: Record<Language, Messages> = { en, uk }

/** localStorage key; each instance (`--instance`) has its own user data, so its own choice. */
export const LANGUAGE_STORAGE_KEY = 'watchpair.language'
type LanguageStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Fills `{name}` placeholders; unknown ones stay as they are. */
function fill(text: string, params: Params | undefined): string {
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

/**
 * The text for a key in a language, with placeholders filled. Plural messages use the
 * `count` param. Falls back to English, then to the key itself.
 */
export function translate(
  messages: Record<Language, Messages>,
  language: Language,
  key: MessageKey,
  params?: Params,
): string {
  const message = messages[language][key] ?? messages[DEFAULT_LANGUAGE][key]
  if (message === undefined) return key
  if (typeof message === 'string') return fill(message, params)
  const count = Number(params?.['count'] ?? 0)
  const form = new Intl.PluralRules(language).select(count)
  const text = message[form] ?? message.other ?? Object.values(message)[0] ?? key
  return fill(text, params)
}

export function parseLanguage(value: unknown): Language | null {
  return LANGUAGES.find((l) => l === value) ?? null
}

/** Ukrainian if the system prefers it (e.g. "uk-UA"), otherwise English. */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const found = parseLanguage(tag.toLowerCase().split('-')[0])
    if (found) return found
  }
  return DEFAULT_LANGUAGE
}

export function loadLanguage(storage: LanguageStorage, preferred: readonly string[]): Language {
  try {
    return parseLanguage(storage.getItem(LANGUAGE_STORAGE_KEY)) ?? detectLanguage(preferred)
  } catch {
    return detectLanguage(preferred)
  }
}

export function saveLanguage(storage: LanguageStorage, language: Language): void {
  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage may be unavailable; the language still applies for this run.
  }
}

/** Sets `<html lang>` so the system (spell check, screen readers, fonts) knows the language. */
export function applyLanguage(root: { lang: string }, language: Language): void {
  root.lang = language
}
