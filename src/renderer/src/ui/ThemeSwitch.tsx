import { useState } from 'react'
import { applyTheme, parseTheme, saveTheme, toggleTheme } from './theme/theme'
import './ThemeSwitch.css'
import { useT } from '../i18n'

/** Title-bar switch between the two themes: a cool and a warm dot, the active one ringed. */
export function ThemeSwitch(): React.JSX.Element {
  const { t } = useT()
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
      aria-label={t('theme.switch.aria', {
        current: t(`theme.name.${theme}`),
        next: t(`theme.name.${next}`),
      })}
      title={t('theme.switch.title', { next: t(`theme.name.${next}`) })}
    >
      <i className="theme-switch__dot theme-switch__dot--cool" />
      <i className="theme-switch__dot theme-switch__dot--warm" />
    </button>
  )
}
