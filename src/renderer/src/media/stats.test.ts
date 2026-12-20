import { describe, expect, it } from 'vitest'
import { isHardware, summarizeStats, type StatsEntry } from './stats'

const report = (list: StatsEntry[]) => new Map(list.map((e) => [e.id, e]))

const pair = (rtt: number): StatsEntry => ({
  id: 'CP1',
  type: 'candidate-pair',
  timestamp: 0,
  nominated: true,
  state: 'succeeded',
  currentRoundTripTime: rtt,
})
const codec: StatsEntry = { id: 'C1', type: 'codec', timestamp: 0, mimeType: 'video/H264' }

const sender = (t: number, bytes: number, packets: number, lost: number) =>
  report([
    {
      id: 'OV',
      type: 'outbound-rtp',
      kind: 'video',
      timestamp: t,
      bytesSent: bytes,
      packetsSent: packets,
      codecId: 'C1',
      frameWidth: 2216,
      frameHeight: 1438,
      framesPerSecond: 58,
      encoderImplementation: 'VideoToolbox',
      powerEfficientEncoder: true,
      qualityLimitationReason: 'none',
    },
    { id: 'OA', type: 'outbound-rtp', kind: 'audio', timestamp: t, bytesSent: bytes / 100 },
    {
      id: 'RV',
      type: 'remote-inbound-rtp',
      kind: 'video',
      timestamp: t,
      localId: 'OV',
      packetsLost: lost,
    },
    codec,
    pair(0.004),
  ])

const receiver = (t: number, bytes: number, received: number, lost: number) =>
  report([
    {
      id: 'IV',
      type: 'inbound-rtp',
      kind: 'video',
      timestamp: t,
      bytesReceived: bytes,
      packetsReceived: received,
      packetsLost: lost,
      codecId: 'C1',
      frameWidth: 2216,
      frameHeight: 1438,
      framesPerSecond: 57,
      decoderImplementation: 'ExternalDecoder (VideoToolboxVideoDecoder)',
      powerEfficientDecoder: true,
    },
    codec,
    pair(0.012),
  ])

describe('summarizeStats', () => {
  it('reads the sender side; the first sample has no bitrate or loss yet', () => {
    const first = summarizeStats(sender(1000, 1_000_000, 1000, 0), null)
    expect(first?.stats).toEqual({
      direction: 'send',
      width: 2216,
      height: 1438,
      fps: 58,
      bitrate: null,
      codec: 'H264',
      hardware: true,
      implementation: 'VideoToolbox',
      rtt: 4,
      packetLoss: null,
      limitation: 'none',
    })
  })

  it('computes bitrate (video + audio) and loss over the interval', () => {
    const first = summarizeStats(sender(1000, 1_000_000, 1000, 0), null)
    const second = summarizeStats(sender(2000, 2_000_000, 2000, 10), first)
    expect(second?.stats.bitrate).toBe((1_000_000 + 10_000) * 8)
    expect(second?.stats.packetLoss).toBe(1)
  })

  it('reads the viewer side, without a limitation', () => {
    const first = summarizeStats(receiver(1000, 0, 0, 0), null)
    const second = summarizeStats(receiver(3000, 5_000_000, 990, 10), first)
    expect(second?.stats).toMatchObject({
      direction: 'receive',
      fps: 57,
      bitrate: 20_000_000,
      packetLoss: 1,
      hardware: true,
      rtt: 12,
      limitation: null,
    })
  })

  it('is null when no video flows', () => {
    expect(summarizeStats(report([codec, pair(0.01)]), null)).toBeNull()
  })
})

describe('isHardware', () => {
  it('trusts the power-efficient flag, else guesses from the name', () => {
    expect(isHardware(false, 'VideoToolbox')).toBe(false)
    expect(isHardware(undefined, 'OpenH264')).toBe(false)
    expect(isHardware(undefined, 'MediaFoundationVideoEncodeAccelerator')).toBe(true)
    expect(isHardware(undefined, 'unknown')).toBeNull()
    expect(isHardware(undefined, null)).toBeNull()
  })
})
