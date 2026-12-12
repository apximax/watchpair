/** The parts of MediaStreamTrack we read (structural, so tests can pass plain objects). */
export interface TrackLike {
  label: string
  readyState: 'live' | 'ended'
  getSettings(): { width?: number; height?: number; frameRate?: number }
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
  audio: { label: string; readyState: 'live' | 'ended' } | null
}

/** A snapshot of the stream's first video and audio track. */
export function describeStream(stream: StreamLike): StreamInfo {
  const [video] = stream.getVideoTracks()
  const [audio] = stream.getAudioTracks()
  const settings = video?.getSettings()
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
    audio: audio ? { label: audio.label, readyState: audio.readyState } : null,
  }
}
