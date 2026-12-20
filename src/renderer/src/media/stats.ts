/** One entry of an RTCStatsReport, loosely typed (fields differ between Chromium versions). */
export interface StatsEntry {
  id: string
  type: string
  timestamp: number
  [key: string]: unknown
}

/** An RTCStatsReport or a Map of entries (tests). */
export type StatsReportLike = Pick<ReadonlyMap<string, StatsEntry>, 'get' | 'forEach'>

/** What the status indicator and the sharing screen show; null fields are unknown. */
export interface ConnectionStats {
  /** `send`: we share; `receive`: we watch. */
  direction: 'send' | 'receive'
  width: number | null
  height: number | null
  fps: number | null
  /** Video + audio, bits per second, over the last interval. */
  bitrate: number | null
  /** E.g. "H264". */
  codec: string | null
  /** Hardware encoder (send) or decoder (receive). */
  hardware: boolean | null
  implementation: string | null
  /** Round-trip time, ms. */
  rtt: number | null
  /** Lost packets over the last interval, %. */
  packetLoss: number | null
  /** Why the encoder lowers quality (send only): `none`, `bandwidth`, `cpu`, `other`. */
  limitation: string | null
}

/** Counters kept between samples for the per-interval values. */
export interface StatsSample {
  stats: ConnectionStats
  timestamp: number
  bytes: number
  packets: number
  lost: number
}

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const str = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null

const SOFTWARE = /openh264|libvpx|libaom|dav1d|ffmpeg|libyuv|software/i
const HARDWARE = /videotoolbox|mediafoundation|vaapi|d3d11|nvenc|nvidia|amf|qsv|intel|external/i

/** Hardware from the power-efficient flag, else guessed from the implementation name. */
export function isHardware(flag: unknown, implementation: string | null): boolean | null {
  if (typeof flag === 'boolean') return flag
  if (!implementation) return null
  if (SOFTWARE.test(implementation)) return false
  if (HARDWARE.test(implementation)) return true
  return null
}

function entries(report: StatsReportLike): StatsEntry[] {
  const list: StatsEntry[] = []
  report.forEach((entry) => list.push(entry))
  return list
}

/** The busiest RTP stream of a type and kind (after a source change the old one lingers). */
function busiest(list: StatsEntry[], type: string, kind: string, bytesKey: string) {
  return list
    .filter((e) => e.type === type && e.kind === kind)
    .sort((a, b) => (num(b[bytesKey]) ?? 0) - (num(a[bytesKey]) ?? 0))[0]
}

/**
 * Summarizes a stats report for the share in progress: our outbound video if we send, else the
 * inbound video. Bitrate and packet loss are computed against the previous sample. Returns null
 * when no video flows.
 */
export function summarizeStats(
  report: StatsReportLike,
  previous: StatsSample | null,
): StatsSample | null {
  const list = entries(report)
  const outVideo = busiest(list, 'outbound-rtp', 'video', 'bytesSent')
  const inVideo = busiest(list, 'inbound-rtp', 'video', 'bytesReceived')
  const send = outVideo && (num(outVideo['bytesSent']) ?? 0) > 0 ? outVideo : null
  const video = send ?? inVideo
  if (!video) return null
  const direction = send ? 'send' : 'receive'

  const bytesKey = send ? 'bytesSent' : 'bytesReceived'
  const audio = busiest(list, send ? 'outbound-rtp' : 'inbound-rtp', 'audio', bytesKey)
  const bytes = (num(video[bytesKey]) ?? 0) + (num(audio?.[bytesKey]) ?? 0)

  let packets: number
  let lost: number
  if (send) {
    const remote = list.find((e) => e.type === 'remote-inbound-rtp' && e['localId'] === video.id)
    packets = num(video['packetsSent']) ?? 0
    lost = num(remote?.['packetsLost']) ?? 0
  } else {
    packets = (num(video['packetsReceived']) ?? 0) + (num(video['packetsLost']) ?? 0)
    lost = num(video['packetsLost']) ?? 0
  }

  const timestamp = video.timestamp
  const usable =
    previous && previous.stats.direction === direction && timestamp > previous.timestamp
  const seconds = usable ? (timestamp - previous.timestamp) / 1000 : 0
  const bitrate =
    usable && bytes >= previous.bytes ? ((bytes - previous.bytes) * 8) / seconds : null
  const sentDelta = usable ? packets - previous.packets : 0
  const packetLoss =
    usable && sentDelta > 0
      ? Math.max(0, Math.min(100, ((lost - previous.lost) / sentDelta) * 100))
      : null

  const codecEntry = report.get(String(video['codecId'] ?? ''))
  const codec = str(codecEntry?.['mimeType'])?.replace(/^video\//i, '') ?? null
  const implementation = str(video[send ? 'encoderImplementation' : 'decoderImplementation'])
  const hardware = isHardware(
    video[send ? 'powerEfficientEncoder' : 'powerEfficientDecoder'],
    implementation,
  )

  const pair =
    list.find(
      (e) => e.type === 'candidate-pair' && e['nominated'] === true && e['state'] === 'succeeded',
    ) ?? list.find((e) => e.type === 'candidate-pair' && e['nominated'] === true)
  const rttSeconds = num(pair?.['currentRoundTripTime'])

  return {
    timestamp,
    bytes,
    packets,
    lost,
    stats: {
      direction,
      width: num(video['frameWidth']),
      height: num(video['frameHeight']),
      fps: num(video['framesPerSecond']),
      bitrate,
      codec,
      hardware,
      implementation,
      rtt: rttSeconds === null ? null : Math.round(rttSeconds * 1000),
      packetLoss,
      limitation: send ? str(video['qualityLimitationReason']) : null,
    },
  }
}
