import { useEffect, useRef, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import {
  describeStream,
  initialAudioActivity,
  monitorAudioLevel,
  nextAudioActivity,
  startCapture,
  stopCapture,
  type AudioActivity,
  type StreamInfo,
} from '../media'
import { AudioMeter } from './AudioMeter'
import { CapturePreview } from './CapturePreview'
import './CapturePanel.css'

interface CapturePanelProps {
  /** The source selected in the picker; capture stops when it changes. */
  source: CaptureSource | null
}

const AUDIO_SETTINGS_HINT =
  'System Settings → Privacy & Security → Screen & System Audio Recording → watchpair'

/** Starts/stops capture of the selected source and shows the state of its tracks. */
export function CapturePanel({ source }: CapturePanelProps): React.JSX.Element {
  const streamRef = useRef<MediaStream | null>(null)
  const stopMonitorRef = useRef<(() => void) | null>(null)
  const [info, setInfo] = useState<StreamInfo | null>(null)
  const [audio, setAudio] = useState<AudioActivity | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [peak, setPeak] = useState(0)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const release = (): void => {
    stopMonitorRef.current?.()
    stopMonitorRef.current = null
    if (streamRef.current) stopCapture(streamRef.current)
    streamRef.current = null
  }

  const stop = (): void => {
    release()
    setInfo(null)
    setAudio(null)
    setStream(null)
    setPeak(0)
  }

  // A new source (or unmount) ends the current capture and clears what it showed.
  useEffect(
    () => () => {
      release()
      setInfo(null)
      setAudio(null)
      setStream(null)
      setPeak(0)
    },
    [source?.id],
  )

  const start = async (): Promise<void> => {
    stop()
    setError(null)
    setStarting(true)
    try {
      const stream = await startCapture()
      streamRef.current = stream
      setStream(stream)
      const refresh = (): void => setInfo(describeStream(stream))
      for (const track of stream.getTracks()) track.addEventListener('ended', refresh)
      refresh()

      const [audioTrack] = stream.getAudioTracks()
      if (audioTrack) {
        const reading = (peak: number) => ({
          now: performance.now(),
          peak,
          ended: audioTrack.readyState === 'ended',
        })
        setAudio(nextAudioActivity(initialAudioActivity(performance.now()), reading(0)))
        audioTrack.addEventListener('ended', () =>
          setAudio((s) => s && nextAudioActivity(s, reading(0))),
        )
        stopMonitorRef.current = monitorAudioLevel(audioTrack, (level) => {
          setPeak(level)
          setAudio((s) => s && nextAudioActivity(s, reading(level)))
        })
      }
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
    } finally {
      setStarting(false)
    }
  }

  const capturing = info !== null && info.video?.readyState === 'live'

  return (
    <section className="capture-panel card">
      <div className="capture-panel__actions">
        {capturing ? (
          <button type="button" className="btn btn--danger" onClick={stop}>
            Stop capture
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void start()}
            disabled={!source || starting}
          >
            {starting ? 'Starting…' : 'Start capture'}
          </button>
        )}
        {!source && <span className="muted">Select a source first.</span>}
      </div>

      {error && <p className="note note--error">Capture failed: {error}</p>}

      {info && (
        <dl className="capture-panel__status">
          <dt>Video</dt>
          <dd data-testid="video-status">
            {info.video
              ? `${info.video.width ?? '?'}×${info.video.height ?? '?'} @ ${info.video.frameRate ?? '?'} fps · ${info.video.readyState}`
              : 'no video track'}
          </dd>
          <dt>Audio</dt>
          <dd data-testid="audio-status">
            {info.audio
              ? `${info.audio.label || 'system audio'} · ${info.audio.readyState}${audioSuffix(audio)}`
              : 'no audio track'}
            {info.audio?.readyState === 'live' && <AudioMeter peak={peak} />}
          </dd>
        </dl>
      )}

      {capturing && stream && <CapturePreview stream={stream} />}

      {info && <AudioWarning hasTrack={info.audio !== null} activity={audio} />}
    </section>
  )
}

function audioSuffix(activity: AudioActivity | null): string {
  switch (activity?.status) {
    case 'active':
      return ' · signal ok'
    case 'waiting':
    case 'silent':
      return ' · waiting for sound…'
    default:
      return ''
  }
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
        {hasTrack ? 'System audio stopped.' : 'No system audio is being captured.'} The other person
        will get video without sound. Check {AUDIO_SETTINGS_HINT}, then start capture again.
      </p>
    )
  }
  if (activity?.status === 'silent') {
    return (
      <p className="note" data-testid="audio-warning">
        No system audio detected yet. If something is playing and you still see this, audio may not
        be captured: check {AUDIO_SETTINGS_HINT}.
      </p>
    )
  }
  return null
}
