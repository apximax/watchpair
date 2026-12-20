/**
 * Audio constraints for system audio: Chromium treats captured audio like a microphone by
 * default (mono, echo cancellation, noise suppression, auto gain), which degrades movie sound.
 */
export const SYSTEM_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 2,
}

/**
 * Video constraints: the source's own size, scaled down (aspect kept, never up) to fit
 * 2560×1440, at 60 fps. Chromium's default is 30 fps at full size (3024×1964 on a Retina Mac).
 * Frames only arrive when the source changes, so a still screen sends far fewer.
 */
export const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { max: 2560 },
  height: { max: 1440 },
  frameRate: { ideal: 60, max: 60 },
}

/**
 * Captures the source selected in the picker (main answers getDisplayMedia with it) together
 * with system audio.
 */
export function startCapture(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({
    video: VIDEO_CONSTRAINTS,
    audio: SYSTEM_AUDIO_CONSTRAINTS,
  })
}

/** Stops every track of the stream. */
export function stopCapture(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}
