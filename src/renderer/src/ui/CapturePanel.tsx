import { useEffect, useRef, useState } from 'react'
import type { CaptureSource } from '../../../shared/api'
import { describeStream, startCapture, stopCapture, type StreamInfo } from '../media'
import './CapturePanel.css'

interface CapturePanelProps {
  /** The source selected in the picker; capture stops when it changes. */
  source: CaptureSource | null
}

/** Starts/stops capture of the selected source and shows the state of its tracks. */
export function CapturePanel({ source }: CapturePanelProps): React.JSX.Element {
  const streamRef = useRef<MediaStream | null>(null)
  const [info, setInfo] = useState<StreamInfo | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stop = (): void => {
    if (streamRef.current) stopCapture(streamRef.current)
    streamRef.current = null
    setInfo(null)
  }

  // A new source (or unmount) ends the current capture.
  useEffect(() => {
    return () => {
      if (streamRef.current) stopCapture(streamRef.current)
      streamRef.current = null
    }
  }, [source?.id])

  const start = async (): Promise<void> => {
    stop()
    setError(null)
    setStarting(true)
    try {
      const stream = await startCapture()
      streamRef.current = stream
      const refresh = (): void => setInfo(describeStream(stream))
      for (const track of stream.getTracks()) track.addEventListener('ended', refresh)
      refresh()
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
    } finally {
      setStarting(false)
    }
  }

  const capturing = info !== null && info.video?.readyState === 'live'

  return (
    <section className="capture-panel">
      <div className="capture-panel__actions">
        {capturing ? (
          <button type="button" onClick={stop}>
            Stop capture
          </button>
        ) : (
          <button type="button" onClick={() => void start()} disabled={!source || starting}>
            {starting ? 'Starting…' : 'Start capture'}
          </button>
        )}
        {!source && <span className="capture-panel__hint">Select a source first.</span>}
      </div>

      {error && <p className="capture-panel__error">Capture failed: {error}</p>}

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
              ? `${info.audio.label || 'system audio'} · ${info.audio.readyState}`
              : 'no audio track'}
          </dd>
        </dl>
      )}
    </section>
  )
}
