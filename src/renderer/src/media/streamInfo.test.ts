import { describe, expect, it } from 'vitest'
import { describeStream, formatAudio, type TrackLike } from './streamInfo'

const track = (
  label: string,
  settings: ReturnType<TrackLike['getSettings']> = {},
  readyState: TrackLike['readyState'] = 'live',
): TrackLike => ({ label, readyState, getSettings: () => settings })

describe('describeStream', () => {
  it('describes video and audio tracks', () => {
    const info = describeStream({
      getVideoTracks: () => [track('screen:1:0', { width: 2560, height: 1440, frameRate: 59.94 })],
      getAudioTracks: () => [track('System Audio', { channelCount: 2, sampleRate: 48000 })],
    })
    expect(info).toEqual({
      video: { label: 'screen:1:0', readyState: 'live', width: 2560, height: 1440, frameRate: 60 },
      audio: { label: 'System Audio', readyState: 'live', channelCount: 2, sampleRate: 48000 },
    })
  })

  it('reports missing tracks and settings as null', () => {
    const info = describeStream({
      getVideoTracks: () => [track('window', {}, 'ended')],
      getAudioTracks: () => [],
    })
    expect(info.video).toEqual({
      label: 'window',
      readyState: 'ended',
      width: null,
      height: null,
      frameRate: null,
    })
    expect(info.audio).toBeNull()
  })

  it('handles a stream without video', () => {
    expect(describeStream({ getVideoTracks: () => [], getAudioTracks: () => [] }).video).toBeNull()
  })
})

describe('formatAudio', () => {
  it('names channel layouts and the sample rate', () => {
    expect(formatAudio({ channelCount: 2, sampleRate: 48000 })).toEqual({
      channels: 'stereo',
      kHz: 48,
    })
    expect(formatAudio({ channelCount: 1, sampleRate: 44100 })).toEqual({
      channels: 'mono',
      kHz: 44.1,
    })
    expect(formatAudio({ channelCount: 6, sampleRate: null })).toEqual({ channels: 6, kHz: null })
  })

  it('returns null when nothing is known', () => {
    expect(formatAudio({ channelCount: null, sampleRate: null })).toBeNull()
  })
})
