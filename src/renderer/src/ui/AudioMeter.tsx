import { peakToPercent } from '../media'
import './AudioMeter.css'

/** Horizontal level meter for the captured system audio. */
export function AudioMeter({ peak }: { peak: number }): React.JSX.Element {
  const percent = Math.round(peakToPercent(peak))
  return (
    <div
      className="audio-meter"
      role="meter"
      aria-label="System audio level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div className="audio-meter__fill" style={{ width: `${percent}%` }} />
    </div>
  )
}
