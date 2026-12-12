import { describe, expect, it } from 'vitest'

// Guard for the localization rule: UI text comes from locales/*.json through t(), never inline.
const components = import.meta.glob<string>('../ui/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** JSX text between tags that contains a letter, e.g. `>Create session<`. */
const JSX_TEXT = />([^<>{}]*\p{L}[^<>{}]*)</gu
/** Text attributes with a literal value containing a letter, e.g. `title="Copy"`. */
const TEXT_ATTR = /\b(aria-label|title|placeholder|alt)="([^"]*\p{L}[^"]*)"/gu

describe('ui components', () => {
  it('are found', () => {
    expect(Object.keys(components).length).toBeGreaterThan(5)
  })

  it('have no inline user-facing text', () => {
    const offenders: string[] = []
    for (const [file, source] of Object.entries(components)) {
      // Drop comments and TypeScript generics/arrows that look like tags.
      const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      for (const match of code.matchAll(JSX_TEXT)) {
        const text = match[1]?.trim() ?? ''
        // Skip TypeScript, not JSX: `=> Partial<T>` (arrow) and `<A, B>(…)` (generics).
        if (code[match.index - 1] === '=' || /[=;:()]/.test(text)) continue
        offenders.push(`${file}: >${text}<`)
      }
      for (const match of code.matchAll(TEXT_ATTR)) offenders.push(`${file}: ${match[0]}`)
    }
    expect(offenders).toEqual([])
  })
})
