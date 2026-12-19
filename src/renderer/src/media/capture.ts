import { startAppAudio } from './appAudio'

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
export async function startCapture(): Promise<MediaStream> {
  // Spike for #27: per-app audio instead of the system mix where the OS supports it.
  // `localStorage['watchpair.appAudio'] = 'off'` turns it off.
  const appAudio =
    localStorage.getItem('watchpair.appAudio') !== 'off' &&
    (await window.watchpair.appAudio.isSupported().catch(() => false))
  if (appAudio) {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    try {
      const { track, detail } = await startAppAudio()
      appAudioDetails.set(track, detail)
      stream.addTrack(track)
      return stream
    } catch (error) {
      console.warn('[appAudio] falling back to system audio', error)
      stopCapture(stream)
    }
  }
  return navigator.mediaDevices.getDisplayMedia({ video: true, audio: SYSTEM_AUDIO_CONSTRAINTS })
}

const appAudioDetails = new WeakMap<MediaStreamTrack, string>()

/** What a per-app audio track captures (spike diagnostics), or null for system audio. */
export function appAudioDetail(track: MediaStreamTrack | undefined): string | null {
  return (track && appAudioDetails.get(track)) ?? null
}

/** Stops every track of the stream. */
export function stopCapture(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}
