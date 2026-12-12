import { useState } from 'react'
import { applyTheme, parseTheme, saveTheme, THEME_LABELS, toggleTheme } from './theme/theme'
import './ThemeSwitch.css'

/** Title-bar switch between the two themes: a cool and a warm dot, the active one ringed. */
export function ThemeSwitch(): React.JSX.Element {
  // main.tsx applies the stored theme before the first render; start from that.
  const [theme, setTheme] = useState(() => parseTheme(document.documentElement.dataset['theme']))
  const next = toggleTheme(theme)

  const onClick = (): void => {
    applyTheme(document.documentElement, next)
    saveTheme(localStorage, next)
    setTheme(next)
  }

  return (
    <button
      type="button"
      className="theme-switch"
      data-active={theme}
      onClick={onClick}
      aria-label={`Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[next]}`}
      title={`Switch to ${THEME_LABELS[next]}`}
    >
      <i className="theme-switch__dot theme-switch__dot--cool" />
      <i className="theme-switch__dot theme-switch__dot--warm" />
    </button>
  )
}
