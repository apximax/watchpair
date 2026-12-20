import { LanguageSwitch } from './LanguageSwitch'
import type { ConnectionStats } from '../media'
import { StatusPill, type PillStatus } from './StatusPill'
import { ThemeSwitch } from './ThemeSwitch'
import { useCopy } from './useCopy'
import './AppHeader.css'
import { useT } from '../i18n'

interface AppHeaderProps {
  /** `--instance` id, shown so two local instances are easy to tell apart. */
  instance: string | null
  /** Small muted line on the right, e.g. platform and versions (outside a session). */
  meta?: string
  /** Session code chip; the lobby shows the code itself, so it passes none. */
  code?: string | null
  /** Session status pill; refined by the status indicator (#15). */
  status?: PillStatus | null
  /** Live stats behind the status pill (#20). */
  stats?: ConnectionStats | null
  signaling?: string
}

/** The top bar inside the window: brand, instance, session code and status, theme switch. */
export function AppHeader({
  instance,
  meta,
  code,
  status,
  stats,
  signaling,
}: AppHeaderProps): React.JSX.Element {
  const { t } = useT()
  const { copied, copy } = useCopy()
  return (
    <header className="app-header">
      <span className="app-header__brand">{t('app.name')}</span>
      {instance && <span className="app-header__instance mono">{instance}</span>}
      {code && (
        <button
          type="button"
          className="app-header__code mono"
          onClick={() => copy(code)}
          title={t('header.copyCode')}
        >
          {code} <span className="muted">{copied ? '✓' : '⧉'}</span>
        </button>
      )}
      <span className="app-header__spacer" />
      {meta && <span className="app-header__meta muted">{meta}</span>}
      {status && <StatusPill status={status} stats={stats} signaling={signaling} />}
      <LanguageSwitch />
      <ThemeSwitch />
    </header>
  )
}
