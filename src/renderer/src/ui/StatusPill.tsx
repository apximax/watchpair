import { useT } from '../i18n'
import type { SessionStatus } from '../session'
import './StatusPill.css'

/** The session status, or `full` when we were refused (two people already in). */
export type PillStatus = SessionStatus | 'full'

const TONE: Record<PillStatus, string> = {
  joining: 'pill--warn',
  waiting: 'pill--warn',
  connected: '',
  reconnecting: 'pill--warn status-pill--pulse',
  disconnected: 'pill--bad',
  full: 'pill--bad',
}

/** Screen map S9: the connection status, in the header and on the viewer. */
export function StatusPill({ status }: { status: PillStatus }): React.JSX.Element {
  const { t } = useT()
  return (
    <span className={`pill status-pill ${TONE[status]}`} role="status" data-status={status}>
      {t(`header.status.${status}`)}
    </span>
  )
}
