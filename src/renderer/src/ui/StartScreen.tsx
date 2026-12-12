import { useState } from 'react'
import {
  extractSessionCode,
  formatCodeInput,
  invalidCodeHint,
  normalizeSessionCode,
  SESSION_CODE_LENGTH,
} from '../session'
import './StartScreen.css'
import { useT } from '../i18n'

interface StartScreenProps {
  onCreate: () => void
  /** Called with the canonical 12-character code. */
  onJoin: (code: string) => void
}

/** Screen map S1: create a session or join one by its code. */
export function StartScreen({ onCreate, onJoin }: StartScreenProps): React.JSX.Element {
  const { t } = useT()
  const [value, setValue] = useState('')
  const [touched, setTouched] = useState(false)
  const code = normalizeSessionCode(value)
  const hint = touched && value !== '' ? invalidCodeHint(value) : null

  const join = (): void => {
    setTouched(true)
    if (code) onJoin(code)
  }

  const onPaste = (event: React.ClipboardEvent<HTMLInputElement>): void => {
    const found = extractSessionCode(event.clipboardData.getData('text'))
    if (!found) return
    event.preventDefault()
    setValue(formatCodeInput(found))
    setTouched(true)
  }

  return (
    <section className="start">
      <div className="start__logo">{t('app.name')}</div>
      <p className="start__tagline muted">{t('start.tagline')}</p>

      <button type="button" className="btn btn--primary start__create" onClick={onCreate}>
        {t('start.create')}
      </button>

      <div className="start__sep">{t('start.or')}</div>

      <form
        className="start__join"
        onSubmit={(event) => {
          event.preventDefault()
          join()
        }}
      >
        <input
          className="input start__input"
          value={value}
          onChange={(event) => setValue(formatCodeInput(event.target.value))}
          onBlur={() => setTouched(true)}
          onPaste={onPaste}
          placeholder={t('start.codePlaceholder')}
          aria-label={t('start.codeLabel')}
          aria-invalid={hint !== null}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="btn" disabled={!code}>
          {t('start.join')}
        </button>
      </form>
      <p className={`start__hint${hint ? ' is-error' : ''}`} role="status">
        {hint ? t(`start.invalid.${hint}`, { count: SESSION_CODE_LENGTH }) : t('start.hint')}
      </p>
    </section>
  )
}
