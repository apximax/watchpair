import { LANGUAGES, useT } from '../i18n'
import './LanguageSwitch.css'

/** Header switch between the UI languages (EN / UA), next to the theme switch. */
export function LanguageSwitch(): React.JSX.Element {
  const { t, language, setLanguage } = useT()
  return (
    <div className="language-switch" role="group" aria-label={t('language.switch')}>
      {LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === language}
          aria-label={t(`language.name.${code}`)}
          title={t(`language.name.${code}`)}
          onClick={() => setLanguage(code)}
        >
          {t(`language.short.${code}`)}
        </button>
      ))}
    </div>
  )
}
