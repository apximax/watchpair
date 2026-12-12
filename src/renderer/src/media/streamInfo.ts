/** The parts of MediaStreamTrack we read (structural, so tests can pass plain objects). */
export interface TrackLike {
  label: string
  readyState: 'live' | 'ended'
  getSettings(): {
    width?: number
    height?: number
    frameRate?: number
    channelCount?: number
    sampleRate?: number
  }
}

export interface StreamLike {
  getVideoTracks(): TrackLike[]
  getAudioTracks(): TrackLike[]
}

export interface StreamInfo {
  video: {
    label: string
    readyState: 'live' | 'ended'
    width: number | null
    height: number | null
    frameRate: number | null
  } | null
  audio: {
    label: string
    readyState: 'live' | 'ended'
    channelCount: number | null
    sampleRate: number | null
  } | null
}

/** A snapshot of the stream's first video and audio track. */
export function describeStream(stream: StreamLike): StreamInfo {
  const [video] = stream.getVideoTracks()
  const [audio] = stream.getAudioTracks()
  const settings = video?.getSettings()
  const audioSettings = audio?.getSettings()
  return {
    video: video
      ? {
          label: video.label,
          readyState: video.readyState,
          width: settings?.width ?? null,
          height: settings?.height ?? null,
          frameRate: settings?.frameRate != null ? Math.round(settings.frameRate) : null,
        }
      : null,
    audio: audio
      ? {
          label: audio.label,
          readyState: audio.readyState,
          channelCount: audioSettings?.channelCount ?? null,
          sampleRate: audioSettings?.sampleRate ?? null,
        }
      : null,
  }
}

/** Audio format for display: channel layout and sample rate in kHz; null when nothing is known. */
export interface AudioFormat {
  channels: 'mono' | 'stereo' | number | null
  kHz: number | null
}

export function formatAudio(audio: {
  channelCount: number | null
  sampleRate: number | null
}): AudioFormat | null {
  const channels =
    audio.channelCount === 1 ? 'mono' : audio.channelCount === 2 ? 'stereo' : audio.channelCount
  const kHz = audio.sampleRate ? Math.round(audio.sampleRate / 100) / 10 : null
  return channels === null && kHz === null ? null : { channels, kHz }
}
