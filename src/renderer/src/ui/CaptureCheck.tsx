import { formatAudio, type AudioActivity, type AudioFormat, type StreamInfo } from '../media'
import { AudioMeter } from './AudioMeter'
import { CapturePreview } from './CapturePreview'
import './CaptureCheck.css'
import { useT } from '../i18n'
import type { Translate } from '../i18n'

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
  const { t } = useT()
  const live = state.status === 'live' ? state : null
  const video = live?.info.video ?? null
  const audio = live?.info.audio ?? null
  const resolution =
    video && video.width && video.height
      ? `${video.width}×${video.height}${video.frameRate ? ` · ${video.frameRate}` : ''}`
      : null
  const audioFormat = audio ? audioText(formatAudio(audio), t) : null

  return (
    <section className="capture-check card" aria-live="polite">
      {live ? (
        <CapturePreview stream={live.stream} resolution={resolution} />
      ) : (
        <div className="capture-check__placeholder">
          {state.status === 'starting'
            ? t('check.starting')
            : state.status === 'error'
              ? t('check.noPreview')
              : t('check.pick')}
        </div>
      )}

      {state.status === 'error' && (
        <div className="note note--error capture-check__error">
          <span>{t('check.failed', { message: state.message })}</span>
          <button type="button" className="btn" onClick={onRetry}>
            {t('check.retry')}
          </button>
        </div>
      )}

      {live && (
        <>
          <div className="capture-check__meter">
            <span className="capture-check__label">{t('check.systemAudio')}</span>
            {audio?.readyState === 'live' ? (
              <AudioMeter peak={live.peak} />
            ) : (
              <span className="muted">
                {audio ? t('check.audioStopped') : t('check.audioMissing')}
              </span>
            )}
          </div>
          <div className="capture-check__chips" data-testid="track-info">
            {video?.readyState === 'ended' && (
              <span className="chip chip--bad">{t('check.videoEnded')}</span>
            )}
            {video?.width && video.height && (
              <span className="chip">
                {video.width}×{video.height}
              </span>
            )}
            {video?.frameRate && (
              <span className="chip">{t('check.fps', { fps: video.frameRate })}</span>
            )}
            {audioFormat && <span className="chip">{audioFormat}</span>}
          </div>
          <AudioWarning hasTrack={audio !== null} activity={live.audio} />
        </>
      )}

      <div className="capture-check__actions">
        <span className="capture-check__hint muted">{t('check.sessionHint')}</span>
        <button type="button" className="btn" onClick={onCancel} disabled={state.status === 'idle'}>
          {t('check.cancel')}
        </button>
        <button type="button" className="btn btn--primary" disabled>
          {t('check.start')}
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
  const { t } = useT()
  const path = t('audio.settingsPath')
  if (!hasTrack || activity?.status === 'ended') {
    return (
      <p className="note note--error" data-testid="audio-warning">
        <b>{hasTrack ? t('audio.stopped.title') : t('audio.missing.title')}</b>{' '}
        {t('audio.lost.text', { path })}
      </p>
    )
  }
  if (activity?.status === 'silent') {
    return (
      <p className="note" data-testid="audio-warning">
        <b>{t('audio.silent.title')}</b> {t('audio.silent.text', { path })}
      </p>
    )
  }
  return null
}

/** "stereo · 48 kHz" in the current language. */
function audioText(format: AudioFormat | null, t: Translate): string | null {
  if (!format) return null
  const channels =
    format.channels === 'mono'
      ? t('check.mono')
      : format.channels === 'stereo'
        ? t('check.stereo')
        : format.channels !== null
          ? t('check.channels', { count: format.channels })
          : null
  const rate = format.kHz !== null ? t('check.kHz', { kHz: format.kHz }) : null
  return [channels, rate].filter(Boolean).join(' · ')
}
