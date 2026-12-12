import { useEffect, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import { PEER_HINT_AFTER_MS, type SessionSnapshot } from '../session'
import { findLastSource, loadLastSource } from './lastSource'
import { useCopy } from './useCopy'
import './Lobby.css'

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
  const { status, peerSharing, peerLeftAt, error } = session
  const connected = status === 'connected'
  const peerShares = peerSharing !== null
  const { copied, copy } = useCopy()
  const lastSource = useLastSource()
  const hintDue = useAfter(status === 'waiting', PEER_HINT_AFTER_MS)
  const peerLeft = useRecent(peerLeftAt, PEER_LEFT_NOTICE_MS)

  const [first, second, third] = session.code.split('-')

  return (
    <div className="lobby">
      {peerLeft && (
        <div className="lobby__toast" role="status">
          Peer left the session
        </div>
      )}

      <section className="lobby__code card">
        <div className="lobby__label">Session code</div>
        <div className="lobby__coderow">
          <span className="lobby__code-text" aria-label={`Session code ${session.code}`}>
            {first}
            <span className="lobby__dash">-</span>
            {second}
            <span className="lobby__dash">-</span>
            {third}
          </span>
          <button type="button" className="btn" onClick={() => copy(session.code)}>
            ⧉ Copy
          </button>
          {copied && <span className="lobby__copied">Copied</span>}
        </div>
        <p className="lobby__codehint muted">
          Send it to the other person. It is also the session's password: share it only with them.
        </p>
      </section>

      <section className="lobby__peers" aria-label="Participants">
        <div className="lobby__peer">
          <span className="lobby__avatar lobby__avatar--me">Y</span>
          <span className="lobby__who">
            <b>You</b>
            <span>this computer</span>
          </span>
        </div>
        <div className={`lobby__link${connected ? ' is-on' : ''}`}>
          <span>
            {connected ? 'direct P2P' : status === 'joining' ? 'connecting to relays' : ''}
          </span>
        </div>
        {connected ? (
          <div className="lobby__peer">
            <span className="lobby__avatar lobby__avatar--peer">P</span>
            <span className="lobby__who">
              <b>Peer</b>
              <span>
                {peerShares
                  ? `sharing${peerSharing.paused ? ' · paused for you' : ''}`
                  : 'connected'}
              </span>
            </span>
          </div>
        ) : (
          <div className="lobby__peer is-empty">
            <span className="lobby__avatar lobby__avatar--wait" />
            <span className="lobby__who">
              <b className="muted">Waiting for the other person…</b>
              <span>they join with the code</span>
            </span>
          </div>
        )}
      </section>

      {peerSharing?.paused && (
        <div className="lobby__banner">
          <span className="lobby__banner-text">
            <b>Peer is sharing {peerSharing.sourceName}</b>
            <span>Paused for you, nothing is being sent. Watch to resume.</span>
          </span>
          <button type="button" className="btn btn--primary" onClick={onWatch}>
            ▶ Watch
          </button>
        </div>
      )}

      {error === 'room-full' && (
        <div className="note note--error" role="alert">
          <b>This session is full.</b> Two people are already in it. Check the code, or ask for a
          new one.
        </div>
      )}

      {(hintDue || error === 'relay-failed') && !connected && error !== 'room-full' && (
        <div className="note lobby__hint" role="status">
          <b>Peer not showing up?</b> You use {SIGNALING_NAME} signaling: make sure the other person
          uses the same. If relays are blocked on your network, manual connection is coming soon.
        </div>
      )}

      <footer className="lobby__foot">
        <div className="lobby__actions">
          <button type="button" className="btn btn--ghost" onClick={onLeave}>
            Leave
          </button>
          <span className="lobby__spacer" />
          {lastSource && error !== 'room-full' && (
            <button
              type="button"
              className="btn lobby__again"
              disabled={peerShares}
              onClick={() => onShareAgain(lastSource)}
              title={`Share ${lastSource.name} again`}
            >
              <img className="lobby__again-thumb" src={lastSource.thumbnail} alt="" />
              Share again <small>{lastSource.name}</small>
            </button>
          )}
          {error !== 'room-full' && (
            <button
              type="button"
              className="btn btn--primary"
              disabled={peerShares}
              onClick={onShare}
            >
              Share screen
            </button>
          )}
        </div>
        <p className="lobby__caption muted">
          {peerShares
            ? 'Peer is sharing. Only one stream at a time.'
            : connected || error === 'room-full'
              ? ''
              : 'You can pick what to share now.'}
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
