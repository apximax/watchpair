import { describe, expect, it } from 'vitest'
import { preferredVideoCodec, preferVideoCodecs } from './codecs'

const c = (mimeType: string, sdpFmtpLine?: string): RTCRtpCodec => ({
  mimeType,
  clockRate: 90000,
  ...(sdpFmtpLine ? { sdpFmtpLine } : {}),
})
const h264 = (mode: number, profile: string) =>
  c(
    'video/H264',
    `level-asymmetry-allowed=1;packetization-mode=${mode};profile-level-id=${profile}`,
  )

// Chromium's order in Electron 45 on macOS.
const chromium = [
  c('video/VP8'),
  c('video/rtx'),
  h264(1, '42001f'),
  h264(0, '42001f'),
  h264(1, '42e01f'),
  h264(0, '42e01f'),
  h264(1, '4d001f'),
  h264(0, '4d001f'),
  c('video/AV1', 'level-idx=5;profile=0;tier=0'),
  c('video/VP9', 'profile-id=0'),
  h264(1, '640034'),
  c('video/H265', 'level-id=186;profile-id=1;tier-flag=0;tx-mode=SRST'),
  c('video/red'),
  c('video/ulpfec'),
]

const fmtp = (codec: RTCRtpCodec) =>
  codec.sdpFmtpLine
    ?.match(/mode=(\d);profile-level-id=(\w+)/)
    ?.slice(1)
    .join(':')

describe('preferVideoCodecs', () => {
  it('puts H.264 first: mode 1 by profile (High, Main, CB, B), then mode 0', () => {
    const ordered = preferVideoCodecs(chromium)
    expect(ordered.slice(0, 7).map(fmtp)).toEqual([
      '1:640034',
      '1:4d001f',
      '1:42e01f',
      '1:42001f',
      '0:4d001f',
      '0:42e01f',
      '0:42001f',
    ])
  })

  it('keeps every other codec in the browser order, including rtx / red / ulpfec', () => {
    const ordered = preferVideoCodecs(chromium)
    expect(ordered).toHaveLength(chromium.length)
    expect(ordered.slice(7).map((x) => x.mimeType)).toEqual([
      'video/VP8',
      'video/rtx',
      'video/AV1',
      'video/VP9',
      'video/H265',
      'video/red',
      'video/ulpfec',
    ])
  })

  it('can prefer another codec, and falls back to H.264 for an unknown one', () => {
    expect(preferVideoCodecs(chromium, 'video/H265')[0]?.mimeType).toBe('video/H265')
    expect(preferVideoCodecs(chromium, 'video/AV1')[0]?.mimeType).toBe('video/AV1')
    expect(fmtp(preferVideoCodecs(chromium, 'video/XYZ')[0]!)).toBe('1:640034')
  })
})

describe('preferredVideoCodec', () => {
  it('is H.264 unless overridden in storage', () => {
    expect(preferredVideoCodec(null)).toBe('video/H264')
    expect(preferredVideoCodec({ getItem: () => null })).toBe('video/H264')
    expect(preferredVideoCodec({ getItem: () => 'H265' })).toBe('video/H265')
  })
})
