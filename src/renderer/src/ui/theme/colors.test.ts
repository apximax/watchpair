import { describe, expect, it } from 'vitest'

// Guard for the design rule: colours live only in tokens.css; other styles use var(--…).
const styles = import.meta.glob<string>('../**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|lab|lch)\(/i

describe('ui styles', () => {
  it('include the theme files', () => {
    expect(Object.keys(styles)).toEqual(
      expect.arrayContaining(['./tokens.css', './base.css', '../SourcePicker.css']),
    )
    // Without `css: true` in vitest.config.ts, Vitest blanks CSS and this guard would check nothing.
    expect(styles['./base.css']?.length).toBeGreaterThan(0)
  })

  it('use colour tokens instead of colour literals', () => {
    const offenders = Object.entries(styles)
      .filter(([file]) => file !== './tokens.css')
      .flatMap(([file, css]) =>
        css
          .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
          .split('\n')
          .map((line, i) => ({ line, at: i + 1 }))
          .filter(({ line }) => COLOUR_LITERAL.test(line))
          .map(({ line, at }) => `${file}:${at}: ${line.trim()}`),
      )
    expect(offenders).toEqual([])
  })
})
