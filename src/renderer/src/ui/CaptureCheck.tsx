import { formatAudio, type AudioActivity, type StreamInfo } from '../media'
import { AudioMeter } from './AudioMeter'
import { CapturePreview } from './CapturePreview'
import './CaptureCheck.css'

const AUDIO_SETTINGS_HINT =
  'System Settings → Privacy & Security → Screen & System Audio Recording → watchpair'

export type CheckState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'error'; message: string }
  | {
      status: 'live'
      stream: MediaStream
      info: StreamInfo
      audio: AudioActivity | null
      peak: number
    }

interface CaptureCheckProps {
  state: CheckState
  onCancel: () => void
  onRetry: () => void
}

/** Right side of "Choose & check": live preview, audio level, track info, warnings, actions. */
export function CaptureCheck({ state, onCancel, onRetry }: CaptureCheckProps): React.JSX.Element {
  const live = state.status === 'live' ? state : null
  const video = live?.info.video ?? null
  const audio = live?.info.audio ?? null
  const resolution =
    video && video.width && video.height
      ? `${video.width}×${video.height}${video.frameRate ? ` · ${video.frameRate}` : ''}`
      : null
  const audioFormat = audio ? formatAudio(audio) : null

  return (
    <section className="capture-check card" aria-live="polite">
      {live ? (
        <CapturePreview stream={live.stream} resolution={resolution} />
      ) : (
        <div className="capture-check__placeholder">
          {state.status === 'starting'
            ? 'Starting preview…'
            : state.status === 'error'
              ? 'No preview'
              : 'Pick a screen or window to preview it'}
        </div>
      )}

      {state.status === 'error' && (
        <div className="note note--error capture-check__error">
          <span>Capture failed: {state.message}</span>
          <button type="button" className="btn" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {live && (
        <>
          <div className="capture-check__meter">
            <span className="capture-check__label">System audio</span>
            {audio?.readyState === 'live' ? (
              <AudioMeter peak={live.peak} />
            ) : (
              <span className="muted">{audio ? 'stopped' : 'not captured'}</span>
            )}
          </div>
          <div className="capture-check__chips" data-testid="track-info">
            {video?.readyState === 'ended' && <span className="chip chip--bad">video ended</span>}
            {video?.width && video.height && (
              <span className="chip">
                {video.width}×{video.height}
              </span>
            )}
            {video?.frameRate && <span className="chip">{video.frameRate} fps</span>}
            {audioFormat && <span className="chip">{audioFormat}</span>}
          </div>
          <AudioWarning hasTrack={audio !== null} activity={live.audio} />
        </>
      )}

      <div className="capture-check__actions">
        <span className="capture-check__hint muted">Sharing starts once you are in a session</span>
        <button type="button" className="btn" onClick={onCancel} disabled={state.status === 'idle'}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" disabled>
          Start sharing
        </button>
      </div>
    </section>
  )
}

function AudioWarning({
  hasTrack,
  activity,
}: {
  hasTrack: boolean
  activity: AudioActivity | null
}): React.JSX.Element | null {
  if (!hasTrack || activity?.status === 'ended') {
    return (
      <p className="note note--error" data-testid="audio-warning">
        <b>{hasTrack ? 'System audio stopped.' : 'No system audio is being captured.'}</b> The other
        person will get video without sound. Check {AUDIO_SETTINGS_HINT}, then pick the source
        again.
      </p>
    )
  }
  if (activity?.status === 'silent') {
    return (
      <p className="note" data-testid="audio-warning">
        <b>No system audio yet.</b> Play something. If it is playing and you still see this, audio
        may not be captured: check {AUDIO_SETTINGS_HINT}.
      </p>
    )
  }
  return null
}
