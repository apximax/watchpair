import { describe, expect, it } from 'vitest'
import { LANGUAGES, MESSAGES, type Message } from './i18n'

const placeholders = (m: Message): string[] =>
  [
    ...new Set((typeof m === 'string' ? [m] : Object.values(m)).join(' ').match(/\{\w+\}/g) ?? []),
  ].sort()

describe('locale files', () => {
  const en = MESSAGES.en
  const keys = Object.keys(en).sort()

  for (const language of LANGUAGES) {
    const messages = MESSAGES[language]

    it(`${language} has exactly the English keys`, () => {
      expect(Object.keys(messages).sort()).toEqual(keys)
    })

    it(`${language} has no empty texts and the same placeholders as English`, () => {
      for (const key of keys) {
        const message = messages[key as keyof typeof en]
        const texts = typeof message === 'string' ? [message] : Object.values(message)
        expect(texts.length, key).toBeGreaterThan(0)
        for (const text of texts) expect(text?.trim(), key).not.toBe('')
        expect(placeholders(message), key).toEqual(placeholders(en[key as keyof typeof en]))
      }
    })

    it(`${language} plural messages have the forms the language needs`, () => {
      const needed = new Intl.PluralRules(language).resolvedOptions().pluralCategories
      for (const [key, message] of Object.entries(messages)) {
        if (typeof message === 'string') continue
        for (const form of needed) {
          if (form === 'other' && language !== 'en') continue // only used for fractions
          expect(message, `${key}.${form}`).toHaveProperty(form)
        }
      }
    })
  }
})
