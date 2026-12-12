import { describe, expect, it } from 'vitest'
import {
  applyTheme,
  DEFAULT_THEME,
  loadTheme,
  parseTheme,
  saveTheme,
  THEME_STORAGE_KEY,
  toggleTheme,
  type ThemeStorage,
} from './theme'

function memoryStorage(initial: Record<string, string> = {}): ThemeStorage & {
  data: Record<string, string>
} {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

describe('parseTheme', () => {
  it('accepts known themes', () => {
    expect(parseTheme('night-aurora')).toBe('night-aurora')
    expect(parseTheme('cinema-glass')).toBe('cinema-glass')
  })

  it('falls back to the default for anything else', () => {
    for (const value of [null, undefined, '', 'paper', 42, {}]) {
      expect(parseTheme(value)).toBe(DEFAULT_THEME)
    }
  })
})

describe('toggleTheme', () => {
  it('switches between the two themes', () => {
    expect(toggleTheme('night-aurora')).toBe('cinema-glass')
    expect(toggleTheme('cinema-glass')).toBe('night-aurora')
  })
})

describe('loadTheme / saveTheme', () => {
  it('defaults to Night Aurora when nothing is stored', () => {
    expect(loadTheme(memoryStorage())).toBe('night-aurora')
  })

  it('round-trips the saved theme', () => {
    const storage = memoryStorage()
    saveTheme(storage, 'cinema-glass')
    expect(storage.data[THEME_STORAGE_KEY]).toBe('cinema-glass')
    expect(loadTheme(storage)).toBe('cinema-glass')
  })

  it('ignores a corrupted value', () => {
    expect(loadTheme(memoryStorage({ [THEME_STORAGE_KEY]: 'neon' }))).toBe(DEFAULT_THEME)
  })

  it('survives a storage that throws', () => {
    const broken: ThemeStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(loadTheme(broken)).toBe(DEFAULT_THEME)
    expect(() => saveTheme(broken, 'cinema-glass')).not.toThrow()
  })
})

describe('applyTheme', () => {
  it('sets data-theme on the root', () => {
    const root = { dataset: {} as DOMStringMap }
    applyTheme(root, 'cinema-glass')
    expect(root.dataset['theme']).toBe('cinema-glass')
  })
})
