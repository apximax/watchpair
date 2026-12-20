import type { Translate } from '../i18n'
import type { ConnectionStats } from '../media'

/** Mbps with one decimal, e.g. "18.4". */
export const mbps = (bitrate: number): string => (bitrate / 1_000_000).toFixed(1)

/** Packet loss with one decimal, "0" when there is none. */
export const loss = (percent: number): string => (percent === 0 ? '0' : percent.toFixed(1))

/** Rows of the stats popover (S9); rows without data are left out. */
export function statsRows(
  stats: ConnectionStats,
  signaling: string,
  t: Translate,
): { label: string; value: string }[] {
  const rows: { label: string; value: string | null }[] = [
    {
      label: t('stats.resolution'),
      value: stats.width && stats.height ? `${stats.width}×${stats.height}` : null,
    },
    {
      label: t('stats.frameRate'),
      value: stats.fps !== null ? t('check.fps', { fps: Math.round(stats.fps) }) : null,
    },
    {
      label: t('stats.bitrate'),
      value: stats.bitrate !== null ? t('stats.mbps', { value: mbps(stats.bitrate) }) : null,
    },
    {
      label: t('stats.codec'),
      value: stats.codec
        ? stats.hardware === null
          ? stats.codec
          : t('stats.codecValue', {
              codec: stats.codec,
              kind: t(stats.hardware ? 'stats.hardware' : 'stats.software'),
            })
        : null,
    },
    {
      label: t('stats.rtt'),
      value: stats.rtt !== null ? t('stats.ms', { value: stats.rtt }) : null,
    },
    {
      label: t('stats.loss'),
      value:
        stats.packetLoss !== null ? t('stats.percent', { value: loss(stats.packetLoss) }) : null,
    },
    {
      label: t('stats.limitedBy'),
      value: stats.limitation ? limitationText(stats.limitation, t) : null,
    },
    { label: t('stats.signaling'), value: signaling },
  ]
  return rows.filter((row): row is { label: string; value: string } => row.value !== null)
}

function limitationText(reason: string, t: Translate): string {
  switch (reason) {
    case 'none':
      return t('stats.limit.none')
    case 'bandwidth':
      return t('stats.limit.bandwidth')
    case 'cpu':
      return t('stats.limit.cpu')
    default:
      return t('stats.limit.other')
  }
}

/** True when the encoder lowers quality (the pill turns yellow). */
export const isLimited = (stats: ConnectionStats | null): boolean =>
  stats?.limitation !== null && stats?.limitation !== undefined && stats.limitation !== 'none'
