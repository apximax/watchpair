import type { ConnectionStats } from '../media'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import type { PeerSharing, SessionStatus } from '../session'
import { StatusPill } from './StatusPill'
import { useIdle } from './useIdle'
import { loadVolume, saveVolume, type VolumeSetting } from './volume'
import './Viewer.css'

/** Controls and the cursor hide after this long without mouse movement. */
const IDLE_MS = 2500

interface ViewerProps {
  sharing: PeerSharing
  status: SessionStatus
  stats: ConnectionStats | null
  signaling: string
  onStopWatching: () => void
}

/** Screen map S8: the peer's stream. Mockup: watchpair-design/sharing.html#s8. */
export function Viewer({
  sharing,
  status,
  stats,
  signaling,
  onStopWatching,
}: ViewerProps): React.JSX.Element {
  const { t } = useT()
  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [volume, setVolume] = useState<VolumeSetting>(() => loadVolume(localStorage))
  const [fullscreen, setFullscreen] = useState(false)
  const [escHint, setEscHint] = useState(false)
  const { idle, poke } = useIdle(IDLE_MS)

  // Attach the received stream; play explicitly (autoplay with sound is allowed by main).
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = sharing.stream
    if (sharing.stream) void video.play().catch(() => {})
    return () => {
      video.srcObject = null
    }
  }, [sharing.stream])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.volume = volume.volume
    video.muted = volume.muted
    saveVolume(localStorage, volume)
  }, [volume])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen()
  }, [])

  useEffect(() => {
    const onChange = (): void => {
      const on = document.fullscreenElement === rootRef.current
      setFullscreen(on)
      setEscHint(on)
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'F11') {
        event.preventDefault()
        toggleFullscreen()
      }
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) void document.exitFullscreen()
    }
  }, [toggleFullscreen])

  useEffect(() => {
    if (!escHint) return
    const timer = window.setTimeout(() => setEscHint(false), IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [escHint])

  const hidden = idle && sharing.stream !== null

  return (
    <div
      ref={rootRef}
      className={`viewer${hidden ? ' is-idle' : ''}`}
      onMouseMove={poke}
      onDoubleClick={toggleFullscreen}
    >
      <video ref={videoRef} className="viewer__video" autoPlay playsInline />

      {!sharing.stream && (
        <div className="viewer__center">
          <span className="viewer__spin" />
          {t('viewer.starting')}
        </div>
      )}

      {fullscreen && escHint && <div className="viewer__esc">{t('viewer.escHint')}</div>}

      <div className="viewer__bar" onDoubleClick={(event) => event.stopPropagation()}>
        <StatusPill status={status} stats={stats} signaling={signaling} placement="above" />
        <span className="viewer__title">{t('viewer.sharing', { source: sharing.sourceName })}</span>
        <span className="viewer__spacer" />
        <button
          type="button"
          className="viewer__icon"
          onClick={() => setVolume((v) => ({ ...v, muted: !v.muted }))}
          aria-label={volume.muted ? t('viewer.unmute') : t('viewer.mute')}
          title={volume.muted ? t('viewer.unmute') : t('viewer.mute')}
        >
          {volume.muted || volume.volume === 0 ? '🔇' : '🔊'}
        </button>
        <input
          className="viewer__volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume.muted ? 0 : volume.volume}
          onChange={(event) => setVolume({ volume: Number(event.target.value), muted: false })}
          aria-label={t('viewer.volume')}
        />
        <button type="button" className="btn viewer__btn" onClick={onStopWatching}>
          {t('viewer.stopWatching')}
        </button>
        <button
          type="button"
          className="btn viewer__btn"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? t('viewer.exitFullscreen') : t('viewer.fullscreen')}
          title={fullscreen ? t('viewer.exitFullscreen') : t('viewer.fullscreen')}
        >
          {fullscreen ? '⤡' : '⛶'}
        </button>
      </div>
    </div>
  )
}
