import { afterEach, describe, expect, it, vi } from 'vitest'
import { startCapture, SYSTEM_AUDIO_CONSTRAINTS, VIDEO_CONSTRAINTS } from './capture'

describe('startCapture', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks for 1440p60 video and system audio without voice processing', async () => {
    const getDisplayMedia = vi.fn(async () => ({}) as MediaStream)
    vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia } })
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
})
