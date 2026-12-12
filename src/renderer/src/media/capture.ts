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
 * Captures the source selected in the picker (main answers getDisplayMedia with it) together
 * with system audio. Video quality constraints come in #19.
 */
export function startCapture(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({ video: true, audio: SYSTEM_AUDIO_CONSTRAINTS })
}

/** Stops every track of the stream. */
export function stopCapture(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}
