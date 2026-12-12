import type { LobbyStatus } from '../session'
import { ThemeSwitch } from './ThemeSwitch'
import { useCopy } from './useCopy'
import './AppHeader.css'

interface AppHeaderProps {
  /** `--instance` id, shown so two local instances are easy to tell apart. */
  instance: string | null
  /** Small muted line on the right, e.g. platform and versions (outside a session). */
  meta?: string
  /** Session code chip; the lobby shows the code itself, so it passes none. */
  code?: string | null
  /** Session status pill; refined by the status indicator (#15). */
  status?: LobbyStatus | null
}

const STATUS_PILL: Record<LobbyStatus, { text: string; tone: string }> = {
  joining: { text: 'Joining…', tone: 'pill--warn' },
  waiting: { text: 'Waiting for peer', tone: 'pill--warn' },
  connected: { text: 'Connected', tone: '' },
}

/** The top bar inside the window: brand, instance, session code and status, theme switch. */
export function AppHeader({ instance, meta, code, status }: AppHeaderProps): React.JSX.Element {
  const { copied, copy } = useCopy()
  return (
    <header className="app-header">
      <span className="app-header__brand">watchpair</span>
      {instance && <span className="app-header__instance mono">{instance}</span>}
      {code && (
        <button
          type="button"
          className="app-header__code mono"
          onClick={() => copy(code)}
          title="Copy the session code"
        >
          {code} <span className="muted">{copied ? '✓' : '⧉'}</span>
        </button>
      )}
      <span className="app-header__spacer" />
      {meta && <span className="app-header__meta muted">{meta}</span>}
      {status && (
        <span className={`pill ${STATUS_PILL[status].tone}`}>{STATUS_PILL[status].text}</span>
      )}
      <ThemeSwitch />
    </header>
  )
}
