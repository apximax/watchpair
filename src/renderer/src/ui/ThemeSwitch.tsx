import { useState } from 'react'
import { applyTheme, parseTheme, saveTheme, THEMES, type Theme } from './theme/theme'
import './ThemeSwitch.css'
import { useT } from '../i18n'

/** Title-bar theme switch: one dot per theme (cool, warm, festive); the active one is ringed. */
export function ThemeSwitch(): React.JSX.Element {
  const { t } = useT()
  // main.tsx applies the stored theme before the first render; start from that.
  const [theme, setTheme] = useState(() => parseTheme(document.documentElement.dataset['theme']))

  const pick = (next: Theme): void => {
    applyTheme(document.documentElement, next)
    saveTheme(localStorage, next)
    setTheme(next)
  }

  return (
    <span className="theme-switch" role="group" aria-label={t('theme.switch.group')}>
      {THEMES.map((name) => (
        <button
          key={name}
          type="button"
          className={`theme-switch__dot theme-switch__dot--${name}`}
          aria-pressed={theme === name}
          aria-label={t(`theme.name.${name}`)}
          title={t(`theme.name.${name}`)}
          onClick={() => pick(name)}
        />
      ))}
    </span>
  )
}
