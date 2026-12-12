import { litSegments, peakToPercent } from '../media'
import './AudioMeter.css'
import { useT } from '../i18n'

const SEGMENTS = 28
/** The top segments light up in the "hot" colour. */
const HOT_FROM = SEGMENTS - 4

/** Segmented level meter for the captured system audio. */
export function AudioMeter({ peak }: { peak: number }): React.JSX.Element {
  const { t } = useT()
  const percent = Math.round(peakToPercent(peak))
  const lit = litSegments(percent, SEGMENTS)
  return (
    <div
      className="audio-meter"
      role="meter"
      aria-label={t('meter.aria')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <i
          key={i}
          className={
            i < lit
              ? i >= HOT_FROM
                ? 'audio-meter__seg is-hot'
                : 'audio-meter__seg is-on'
              : 'audio-meter__seg'
          }
        />
      ))}
    </div>
  )
}
