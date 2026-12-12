import { useState } from 'react'
import {
  extractSessionCode,
  formatCodeInput,
  invalidCodeHint,
  normalizeSessionCode,
} from '../session'
import './StartScreen.css'

interface StartScreenProps {
  onCreate: () => void
  /** Called with the canonical 12-character code. */
  onJoin: (code: string) => void
}

/** Screen map S1: create a session or join one by its code. */
export function StartScreen({ onCreate, onJoin }: StartScreenProps): React.JSX.Element {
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
      <div className="start__logo">watchpair</div>
      <p className="start__tagline muted">Watch together, peer to peer</p>

      <button type="button" className="btn btn--primary start__create" onClick={onCreate}>
        Create session
      </button>

      <div className="start__sep">or join</div>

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
          placeholder="XXXX-XXXX-XXXX"
          aria-label="Session code"
          aria-invalid={hint !== null}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="btn" disabled={!code}>
          Join
        </button>
      </form>
      <p className={`start__hint${hint ? ' is-error' : ''}`} role="status">
        {hint ?? 'Paste or type the code the other person sent you.'}
      </p>
    </section>
  )
}
