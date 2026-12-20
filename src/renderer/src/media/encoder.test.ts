import { describe, expect, it, vi } from 'vitest'
import {
  applyEncoderSettings,
  ENCODER_SETTINGS,
  withEncoderSettings,
  type ConnectionLike,
  type SenderLike,
} from './encoder'

const params = (encodings: RTCRtpEncodingParameters[]): RTCRtpSendParameters =>
  ({
    transactionId: 't1',
    encodings,
    codecs: [],
    headerExtensions: [],
    rtcp: {},
  }) as RTCRtpSendParameters

describe('withEncoderSettings', () => {
  it('sets every encoding and keeps the rest', () => {
    const result = withEncoderSettings(params([{ active: true, maxBitrate: 1000 }]))
    expect(result.transactionId).toBe('t1')
    expect(result.degradationPreference).toBe('maintain-framerate')
    expect(result.encodings).toEqual([
      { active: true, maxBitrate: 25_000_000, maxFramerate: 60, scaleResolutionDownBy: 1 },
    ])
  })

  it('adds one encoding when there is none', () => {
    expect(withEncoderSettings(params([])).encodings).toHaveLength(1)
  })
})

function fakeSender(track: object | null, encodings: RTCRtpEncodingParameters[] = [{}]) {
  const sender = {
    track,
    encodings,
    getParameters: () => params(sender.encodings),
    setParameters: vi.fn(async (p: RTCRtpSendParameters) => void p),
  }
  return sender as typeof sender & SenderLike
}

function fakeConnection(senders: SenderLike[]) {
  const listeners = new Set<() => void>()
  const connection = {
    signalingState: 'stable' as RTCSignalingState,
    getSenders: () => senders,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    fire: (state: RTCSignalingState) => {
      connection.signalingState = state
      listeners.forEach((fn) => fn())
    },
    listeners,
  }
  return connection as typeof connection & ConnectionLike
}

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('applyEncoderSettings', () => {
  const video = { kind: 'video', contentHint: '' }
  const stream = { getVideoTracks: () => [video] }

  it('configures only this stream’s video sender and leaves the content hint alone', async () => {
    const own = fakeSender(video)
    const audio = fakeSender({ kind: 'audio' })
    const other = fakeSender({ kind: 'video' })
    const connection = fakeConnection([own, audio, other])
    applyEncoderSettings(connection, stream)
    await flush()
    expect(video.contentHint).toBe('')
    expect(own.setParameters).toHaveBeenCalledOnce()
    const sent = own.setParameters.mock.calls[0]![0]
    expect(sent.encodings[0]).toMatchObject({ maxBitrate: ENCODER_SETTINGS.maxBitrate })
    expect(audio.setParameters).not.toHaveBeenCalled()
    expect(other.setParameters).not.toHaveBeenCalled()
    expect(connection.listeners.size).toBe(0)
  })

  it('retries a sender without encodings when the connection is stable again', async () => {
    const sender = fakeSender(video, [])
    const connection = fakeConnection([sender])
    applyEncoderSettings(connection, stream)
    await flush()
    expect(sender.setParameters).not.toHaveBeenCalled()
    sender.encodings = [{}]
    connection.fire('have-local-offer')
    await flush()
    expect(sender.setParameters).not.toHaveBeenCalled()
    connection.fire('stable')
    await flush()
    expect(sender.setParameters).toHaveBeenCalledOnce()
    expect(connection.listeners.size).toBe(0)
  })

  it('applies the rest when degradationPreference is rejected', async () => {
    const sender = fakeSender(video)
    sender.setParameters
      .mockRejectedValueOnce(new TypeError('unsupported'))
      .mockResolvedValueOnce(undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    applyEncoderSettings(fakeConnection([sender]), stream)
    await flush()
    expect(sender.setParameters).toHaveBeenCalledTimes(2)
    expect(sender.setParameters.mock.calls[1]![0].degradationPreference).toBeUndefined()
  })
})
