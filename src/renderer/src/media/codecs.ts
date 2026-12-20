/** Codec preference for the shared video: hardware H.264 by default (ARCHITECTURE.md). */

export const DEFAULT_VIDEO_CODEC = 'video/H264'

/**
 * H.264 profiles, best first: High, Main, Constrained Baseline, Baseline. VideoToolbox encodes
 * High at full resolution even with the receiver's level 3.1 (64001f); Baseline at small sizes
 * falls back to OpenH264.
 */
const H264_PROFILES = ['64', '4d', '42e0', '4200']

function h264Rank(codec: RTCRtpCodec): number {
  const fmtp = codec.sdpFmtpLine ?? ''
  const profile = /profile-level-id=([0-9a-f]+)/i.exec(fmtp)?.[1]?.toLowerCase() ?? ''
  const index = H264_PROFILES.findIndex((p) => profile.startsWith(p))
  const profileRank = index === -1 ? H264_PROFILES.length : index
  // packetization-mode=1 (non-interleaved) is what hardware encoders and Chromium use.
  const modeRank = /packetization-mode=1/.test(fmtp) ? 0 : 1
  return modeRank * 10 + profileRank
}

const sameMime = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * Orders video codecs for setCodecPreferences: `first` (H.264 by default, its entries ranked by
 * packetization mode and profile), then every other codec in the browser's order. Nothing is
 * dropped, so rtx / red / ulpfec keep working. Unknown `first` falls back to H.264.
 */
export function preferVideoCodecs(
  codecs: readonly RTCRtpCodec[],
  first: string = DEFAULT_VIDEO_CODEC,
): RTCRtpCodec[] {
  const wanted = codecs.some((c) => sameMime(c.mimeType, first)) ? first : DEFAULT_VIDEO_CODEC
  const preferred = codecs.filter((c) => sameMime(c.mimeType, wanted))
  if (sameMime(wanted, 'video/H264')) {
    preferred.sort((a, b) => h264Rank(a) - h264Rank(b))
  }
  const rest = codecs.filter((c) => !preferred.includes(c))
  return [...preferred, ...rest]
}

/**
 * The codec to prefer: H.264, or a dev override for experiments,
 * `localStorage['watchpair.codec'] = 'H265' | 'AV1' | 'VP9' | 'VP8'`.
 */
export function preferredVideoCodec(storage: Pick<Storage, 'getItem'> | null): string {
  const override = storage?.getItem('watchpair.codec')?.trim()
  return override ? `video/${override}` : DEFAULT_VIDEO_CODEC
}
