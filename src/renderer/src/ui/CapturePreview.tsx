import { useEffect, useRef } from 'react'
import './CapturePreview.css'
import { useT } from '../i18n'

interface CapturePreviewProps {
  stream: MediaStream
  /** Bottom-right badge, e.g. "2560×1440 · 60". */
  resolution?: string | null
}

/** Muted local preview of the captured stream (muted so audio isn't played a second time). */
export function CapturePreview({ stream, resolution }: CapturePreviewProps): React.JSX.Element {
  const { t } = useT()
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
    <div className="capture-preview">
      <video
        ref={videoRef}
        className="capture-preview__video"
        data-testid="capture-preview"
        autoPlay
        muted
        playsInline
      />
      <span className="capture-preview__badge capture-preview__badge--live">
        {t('preview.badge')}
      </span>
      {resolution && (
        <span className="capture-preview__badge capture-preview__badge--res mono">
          {resolution}
        </span>
      )}
    </div>
  )
}
