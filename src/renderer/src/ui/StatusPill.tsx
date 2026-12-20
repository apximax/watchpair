import { useEffect, useId, useRef, useState } from 'react'
import { useT } from '../i18n'
import type { ConnectionStats } from '../media'
import type { SessionStatus } from '../session'
import { isLimited, statsRows } from './statsText'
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

interface StatusPillProps {
  status: PillStatus
  /** Live stats while a share flows: the pill opens a details popover (#20). */
  stats?: ConnectionStats | null
  signaling?: string
  /** The popover opens above the pill (the viewer's bottom bar) or below (the header). */
  placement?: 'above' | 'below'
}

/** Screen map S9: the connection status, in the header and on the viewer, with stats. */
export function StatusPill({
  status,
  stats = null,
  signaling = '',
  placement = 'below',
}: StatusPillProps): React.JSX.Element {
  const { t } = useT()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)
  const popoverId = useId()
  const tone = status === 'connected' && isLimited(stats) ? 'pill--warn' : TONE[status]
  const label = t(`header.status.${status}`)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    const onPointer = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  if (!stats) {
    return (
      <span className={`pill status-pill ${tone}`} role="status" data-status={status}>
        {label}
      </span>
    )
  }

  return (
    <span className="status-pill__wrap" ref={rootRef}>
      <button
        type="button"
        className={`pill status-pill status-pill--button ${tone}`}
        data-status={status}
        aria-expanded={open}
        aria-controls={popoverId}
        title={t('stats.details')}
        onClick={() => setOpen((o) => !o)}
      >
        <span role="status">{label}</span>
        {stats.rtt !== null && <span className="muted">{t('stats.ms', { value: stats.rtt })}</span>}
      </button>
      {open && (
        <div
          id={popoverId}
          className={`status-pill__popover status-pill__popover--${placement}`}
          role="dialog"
          aria-label={t('stats.details')}
        >
          <p className="status-pill__title">
            {t(stats.direction === 'send' ? 'stats.sending' : 'stats.receiving')}
          </p>
          <dl>
            {statsRows(stats, signaling, t).map((row) => (
              <div key={row.label} className="status-pill__row">
                <dt>{row.label}</dt>
                <dd className="mono">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </span>
  )
}
