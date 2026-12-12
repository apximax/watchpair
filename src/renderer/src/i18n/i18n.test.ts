import { describe, expect, it } from 'vitest'
import {
  detectLanguage,
  LANGUAGE_STORAGE_KEY,
  loadLanguage,
  MESSAGES,
  saveLanguage,
  translate,
  type Messages,
} from './i18n'

const messages = {
  en: { greet: 'Hello, {name}', items: { one: '{count} item', other: '{count} items' } },
  uk: {
    greet: 'Привіт, {name}',
    items: { one: '{count} річ', few: '{count} речі', many: '{count} речей' },
  },
} as unknown as Record<'en' | 'uk', Messages>
type K = Parameters<typeof translate>[2]

describe('translate', () => {
  it('fills placeholders and keeps unknown ones', () => {
    expect(translate(messages, 'uk', 'greet' as K, { name: 'Оля' })).toBe('Привіт, Оля')
    expect(translate(messages, 'en', 'greet' as K)).toBe('Hello, {name}')
  })

  it('picks Ukrainian plural forms', () => {
    const items = (n: number): string => translate(messages, 'uk', 'items' as K, { count: n })
    expect([1, 2, 5, 11, 21, 22, 25].map(items)).toEqual([
      '1 річ',
      '2 речі',
      '5 речей',
      '11 речей',
      '21 річ',
      '22 речі',
      '25 речей',
    ])
    expect(translate(messages, 'en', 'items' as K, { count: 1 })).toBe('1 item')
    expect(translate(messages, 'en', 'items' as K, { count: 3 })).toBe('3 items')
  })

  it('falls back to English, then to the key', () => {
    const partial = { en: { only: 'English only' }, uk: {} } as unknown as Record<
      'en' | 'uk',
      Messages
    >
    expect(translate(partial, 'uk', 'only' as K)).toBe('English only')
    expect(translate(partial, 'uk', 'missing' as K)).toBe('missing')
  })

  it('works on the real locale files', () => {
    expect(translate(MESSAGES, 'uk', 'start.invalid.length', { count: 12 })).toBe(
      'Код має 12 символів.',
    )
    expect(translate(MESSAGES, 'en', 'lobby.paused.title', { source: 'VLC' })).toBe(
      'Peer is sharing VLC',
    )
  })
})

describe('language choice', () => {
  const storage = (value: string | null = null) => {
    const data: Record<string, string> = value ? { [LANGUAGE_STORAGE_KEY]: value } : {}
    return {
      data,
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => void (data[k] = v),
    }
  }

  it('detects Ukrainian from the system, else English', () => {
    expect(detectLanguage(['uk-UA', 'en-US'])).toBe('uk')
    expect(detectLanguage(['de-DE', 'uk'])).toBe('uk')
    expect(detectLanguage(['en-GB'])).toBe('en')
    expect(detectLanguage([])).toBe('en')
  })

  it('prefers the saved choice and ignores junk', () => {
    expect(loadLanguage(storage('uk'), ['en-US'])).toBe('uk')
    expect(loadLanguage(storage('fr'), ['uk-UA'])).toBe('uk')
    const s = storage()
    saveLanguage(s, 'uk')
    expect(s.data[LANGUAGE_STORAGE_KEY]).toBe('uk')
  })
})
