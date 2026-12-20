import { useT } from '../i18n'
import { describeStream, formatAudio, type ConnectionStats } from '../media'
import type { LocalSharing, SessionStatus } from '../session'
import { CapturePreview } from './CapturePreview'
import { loss, mbps } from './statsText'
import './SharingView.css'

interface SharingViewProps {
  sharing: LocalSharing
  status: SessionStatus
  /** Live send stats (#20); the tiles show while the peer is watching. */
  stats: ConnectionStats | null
  onChangeSource: () => void
  onStop: () => void
}

/** Screen map S7: what the streamer sees. Mockup: watchpair-design/sharing.html#s7. */
export function SharingView({
  sharing,
  status,
  stats,
  onChangeSource,
  onStop,
}: SharingViewProps): React.JSX.Element {
  const { t } = useT()
  const info = describeStream(sharing.stream)
  const video = info.video
  const resolution = video?.width && video.height ? `${video.width}×${video.height}` : null
  const audio = info.audio ? formatAudio(info.audio) : null
  const details = [
    resolution,
    video?.frameRate ? t('check.fps', { fps: video.frameRate }) : null,
    audio ? t('sharing.systemAudio') : t('sharing.noAudio'),
  ].filter(Boolean)

  return (
    <div className="sharing">
      <section className="sharing__main card">
        <div className="sharing__head">
          <span className="sharing__rec" />
          <h2>{t('sharing.title')}</h2>
        </div>
        <p className="sharing__src muted">
          <b>{sharing.sourceName}</b> · {details.join(' · ')}
        </p>
        <CapturePreview stream={sharing.stream} resolution={null} />
        <p className="sharing__hidden muted">
          <i />
          {t('sharing.hidden')}
        </p>
      </section>

      <section className="sharing__side">
        <div className="sharing__peer card">
          <span className="sharing__avatar">{t('lobby.avatar.peer')}</span>
          {status === 'reconnecting' ? (
            <span className="sharing__who">
              <b>{t('sharing.reconnecting')}</b>
              <span>{t('sharing.reconnectingSub')}</span>
            </span>
          ) : status === 'disconnected' ? (
            <span className="sharing__who">
              <b>{t('sharing.lost')}</b>
              <span>{t('sharing.lostSub')}</span>
            </span>
          ) : sharing.live ? (
            <span className="sharing__who">
              <b>{t('sharing.peerWatching')}</b>
              <span>{t('sharing.peerWatchingSub')}</span>
            </span>
          ) : (
            <span className="sharing__who">
              <b>{t('sharing.waiting')}</b>
              <span>{t('sharing.waitingSub')}</span>
            </span>
          )}
        </div>
        {sharing.live && stats?.direction === 'send' && (
          <div className="sharing__stats">
            <StatTile
              label={t('stats.frameRate')}
              value={stats.fps !== null ? String(Math.round(stats.fps)) : null}
              unit={t('stats.unit.fps')}
            />
            <StatTile
              label={t('stats.bitrate')}
              value={stats.bitrate !== null ? mbps(stats.bitrate) : null}
              unit={t('stats.unit.mbps')}
            />
            <StatTile
              label={t('stats.latency')}
              value={stats.rtt !== null ? String(stats.rtt) : null}
              unit={t('stats.unit.ms')}
            />
            <StatTile
              label={t('stats.loss')}
              value={stats.packetLoss !== null ? loss(stats.packetLoss) : null}
              unit={t('stats.unit.percent')}
            />
          </div>
        )}
        <div className="sharing__actions">
          <button type="button" className="btn" onClick={onChangeSource}>
            {t('sharing.change')}
          </button>
          <button type="button" className="btn btn--danger" onClick={onStop}>
            {t('sharing.stop')}
          </button>
        </div>
      </section>
    </div>
  )
}

/** One stat tile of the sharing screen (mockup: sharing.html, S7). */
function StatTile({
  label,
  value,
  unit,
}: {
  label: string
  value: string | null
  unit: string
}): React.JSX.Element {
  return (
    <div className="sharing__stat">
      <small>{label}</small>
      <b className="mono">{value ?? '—'}</b> {value !== null && <em>{unit}</em>}
    </div>
  )
}
