import { useEffect, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import { isPeerPresent, PEER_HINT_AFTER_MS, type SessionSnapshot } from '../session'
import { findLastSource, loadLastSource } from './lastSource'
import { useCopy } from './useCopy'
import './Lobby.css'
import { useT } from '../i18n'

/** How long "Peer left the session" stays up. */
const PEER_LEFT_NOTICE_MS = 4000
/** The signaling backend in use; a setting with #22. */
const SIGNALING_NAME = 'Nostr'

interface LobbyProps {
  session: SessionSnapshot
  onLeave: () => void
  onShare: () => void
  onShareAgain: (source: CaptureSource) => void
  /** Resume a stream paused by "Stop watching" (#46). */
  onWatch: () => void
}

/** Screen map S2: the session lobby. Mockup: watchpair-design/lobby.html. */
export function Lobby({
  session,
  onLeave,
  onShare,
  onShareAgain,
  onWatch,
}: LobbyProps): React.JSX.Element {
  const { t } = useT()
  const { status, peerSharing, peerLeftAt, error } = session
  const connected = status === 'connected'
  const present = isPeerPresent(status)
  const peerShares = peerSharing !== null
  const { copied, copy } = useCopy()
  const lastSource = useLastSource()
  const hintDue = useAfter(status === 'waiting', PEER_HINT_AFTER_MS)
  const peerLeft = useRecent(peerLeftAt, PEER_LEFT_NOTICE_MS)
  const sharedFirst =
    useRecent(session.noticeAt, PEER_LEFT_NOTICE_MS) && session.notice === 'peer-shared-first'

  const [first, second, third] = session.code.split('-')

  return (
    <div className="lobby">
      {(peerLeft || sharedFirst) && (
        <div className="lobby__toast" role="status">
          {peerLeft ? t('lobby.peerLeft') : t('lobby.notice.sharedFirst')}
        </div>
      )}

      <section className="lobby__code card">
        <div className="lobby__label">{t('lobby.codeLabel')}</div>
        <div className="lobby__coderow">
          <span
            className="lobby__code-text"
            aria-label={t('lobby.codeAria', { code: session.code })}
          >
            {first}
            <span className="lobby__dash">-</span>
            {second}
            <span className="lobby__dash">-</span>
            {third}
          </span>
          <button type="button" className="btn" onClick={() => copy(session.code)}>
            ⧉ {t('lobby.copy')}
          </button>
          {copied && <span className="lobby__copied">{t('lobby.copied')}</span>}
        </div>
        <p className="lobby__codehint muted">{t('lobby.codeHint')}</p>
      </section>

      <section className="lobby__peers" aria-label={t('lobby.participants')}>
        <div className="lobby__peer">
          <span className="lobby__avatar lobby__avatar--me">{t('lobby.avatar.you')}</span>
          <span className="lobby__who">
            <b>{t('lobby.you')}</b>
            <span>{t('lobby.youSub')}</span>
          </span>
        </div>
        <div className={`lobby__link${connected ? ' is-on' : ''}`}>
          <span>
            {connected
              ? t('lobby.link.direct')
              : status === 'reconnecting'
                ? t('lobby.link.reconnecting')
                : status === 'disconnected'
                  ? t('lobby.link.lost')
                  : status === 'joining'
                    ? t('lobby.link.joining')
                    : ''}
          </span>
        </div>
        {present ? (
          <div className="lobby__peer">
            <span className="lobby__avatar lobby__avatar--peer">{t('lobby.avatar.peer')}</span>
            <span className="lobby__who">
              <b>{t('lobby.peer')}</b>
              <span>
                {status === 'reconnecting'
                  ? t('lobby.peer.reconnecting')
                  : status === 'disconnected'
                    ? t('lobby.peer.lost')
                    : peerShares
                      ? t(peerSharing.paused ? 'lobby.peer.sharingPaused' : 'lobby.peer.sharing')
                      : t('lobby.peer.connected')}
              </span>
            </span>
          </div>
        ) : (
          <div className="lobby__peer is-empty">
            <span className="lobby__avatar lobby__avatar--wait" />
            <span className="lobby__who">
              <b className="muted">{t('lobby.waiting.title')}</b>
              <span>{t('lobby.waiting.sub')}</span>
            </span>
          </div>
        )}
      </section>

      {peerSharing?.paused && (
        <div className="lobby__banner">
          <span className="lobby__banner-text">
            <b>{t('lobby.paused.title', { source: peerSharing.sourceName })}</b>
            <span>{t('lobby.paused.text')}</span>
          </span>
          <button type="button" className="btn btn--primary" onClick={onWatch}>
            {t('lobby.watch')}
          </button>
        </div>
      )}

      {(hintDue || error === 'relay-failed') && !present && (
        <div className="note lobby__hint" role="status">
          <b>{t('lobby.hint.title')}</b> {t('lobby.hint.text', { signaling: SIGNALING_NAME })}
        </div>
      )}

      <footer className="lobby__foot">
        <div className="lobby__actions">
          <button type="button" className="btn btn--ghost" onClick={onLeave}>
            {t('lobby.leave')}
          </button>
          <span className="lobby__spacer" />
          {lastSource && (
            <button
              type="button"
              className="btn lobby__again"
              disabled={peerShares}
              onClick={() => onShareAgain(lastSource)}
              title={t('lobby.shareAgain.title', { source: lastSource.name })}
            >
              <img className="lobby__again-thumb" src={lastSource.thumbnail} alt="" />
              {t('lobby.shareAgain')} <small>{lastSource.name}</small>
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary"
            disabled={peerShares}
            onClick={onShare}
          >
            {t('lobby.share')}
          </button>
        </div>
        <p className="lobby__caption muted">
          {peerShares ? t('lobby.caption.peerShares') : present ? '' : t('lobby.caption.canPick')}
        </p>
      </footer>
    </div>
  )
}

/** The last shared source if it still exists (fresh list), else null. */
function useLastSource(): CaptureSource | null {
  const [source, setSource] = useState<CaptureSource | null>(null)
  useEffect(() => {
    const last = loadLastSource(localStorage)
    if (!last) return
    let alive = true
    window.watchpair.capture.listSources().then(
      (list) => alive && setSource(findLastSource(list, last)),
      () => alive && setSource(null), // no permission or no sources: hide "Share again"
    )
    return () => {
      alive = false
    }
  }, [])
  return source
}

/** True once `active` has held for `ms`; resets when it stops holding. */
function useAfter(active: boolean, ms: number): boolean {
  const [due, setDue] = useState(false)
  useEffect(() => {
    // Reset when the condition stops holding; then wait for `ms`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDue(false)
    if (!active) return
    const timer = window.setTimeout(() => setDue(true), ms)
    return () => window.clearTimeout(timer)
  }, [active, ms])
  return due
}

/** True for `ms` after the timestamp `at`. */
function useRecent(at: number | null, ms: number): boolean {
  const [recent, setRecent] = useState(false)
  useEffect(() => {
    if (at === null) return
    const left = at + ms - Date.now()
    // A new timestamp starts the notice; it hides itself after `ms`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecent(left > 0)
    if (left <= 0) return
    const timer = window.setTimeout(() => setRecent(false), left)
    return () => window.clearTimeout(timer)
  }, [at, ms])
  return recent
}
