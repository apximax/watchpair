import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appAudioDetail,
  startCapture,
  SYSTEM_AUDIO_CONSTRAINTS,
  VIDEO_CONSTRAINTS,
} from './capture'

const appTrack = { kind: 'audio' } as MediaStreamTrack
vi.mock('./appAudio', () => ({
  startAppAudio: vi.fn(async () => ({ track: appTrack, detail: 'Windows screen: test' })),
}))

function stubEnvironment(appAudioSupported: boolean): ReturnType<typeof vi.fn> {
  const stream = { addTrack: vi.fn(), getTracks: () => [] } as unknown as MediaStream
  const getDisplayMedia = vi.fn(async () => stream)
  vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia } })
  vi.stubGlobal('localStorage', { getItem: () => null })
  vi.stubGlobal('window', {
    watchpair: { appAudio: { isSupported: async () => appAudioSupported } },
  })
  return getDisplayMedia
}

describe('startCapture', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks for 1440p60 video and system audio without voice processing', async () => {
    const getDisplayMedia = stubEnvironment(false)
    await startCapture()
    expect(getDisplayMedia).toHaveBeenCalledWith({
      video: VIDEO_CONSTRAINTS,
      audio: SYSTEM_AUDIO_CONSTRAINTS,
    })
    expect(VIDEO_CONSTRAINTS).toEqual({
      width: { max: 2560 },
      height: { max: 1440 },
      frameRate: { ideal: 60, max: 60 },
    })
  })

  it('uses per-app audio where supported, with the same video', async () => {
    const getDisplayMedia = stubEnvironment(true)
    const stream = await startCapture()
    expect(getDisplayMedia).toHaveBeenCalledWith({ video: VIDEO_CONSTRAINTS, audio: false })
    expect(stream.addTrack).toHaveBeenCalledWith(appTrack)
    expect(appAudioDetail(appTrack)).toBe('Windows screen: test')
  })
})
