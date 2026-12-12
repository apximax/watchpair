import { useEffect, useRef } from 'react'
import './CapturePreview.css'

/** Muted local preview of the captured stream (muted so audio isn't played a second time). */
export function CapturePreview({ stream }: { stream: MediaStream }): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    return () => {
      video.srcObject = null
    }
  }, [stream])

  return (
    <video
      ref={videoRef}
      className="capture-preview"
      data-testid="capture-preview"
      autoPlay
      muted
      playsInline
    />
  )
}
