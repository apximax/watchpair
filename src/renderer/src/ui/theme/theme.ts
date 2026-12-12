/** The UI themes; see tokens.css. */
export const THEMES = ['night-aurora', 'cinema-glass'] as const
export type Theme = (typeof THEMES)[number]

export const DEFAULT_THEME: Theme = 'night-aurora'
export const THEME_LABELS: Record<Theme, string> = {
  'night-aurora': 'Night Aurora',
  'cinema-glass': 'Cinema Glass',
}

/** localStorage key. Each instance (`--instance`) has its own user data, so its own choice. */
export const THEME_STORAGE_KEY = 'watchpair.theme'

/** Minimal storage interface (localStorage in the app, a fake in tests). */
export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>

export function parseTheme(value: unknown): Theme {
  return THEMES.find((t) => t === value) ?? DEFAULT_THEME
}

export function toggleTheme(theme: Theme): Theme {
  return theme === 'night-aurora' ? 'cinema-glass' : 'night-aurora'
}

export function loadTheme(storage: ThemeStorage): Theme {
  try {
    return parseTheme(storage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function saveTheme(storage: ThemeStorage, theme: Theme): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage may be unavailable or full; the theme still applies for this run.
  }
}

/** Applies the theme to the document (the tokens are keyed on `data-theme`). */
export function applyTheme(root: { dataset: DOMStringMap }, theme: Theme): void {
  root.dataset['theme'] = theme
}
