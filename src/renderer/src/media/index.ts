// media: capture, audio-track checks, encoder settings and stats. See ARCHITECTURE.md.
export {
  initialAudioActivity,
  nextAudioActivity,
  SIGNAL_THRESHOLD,
  SILENCE_WARNING_MS,
  type AudioActivity,
  type AudioActivityStatus,
} from './audioActivity'
export { monitorAudioLevel } from './audioMonitor'
export { startCapture, stopCapture, SYSTEM_AUDIO_CONSTRAINTS } from './capture'
export { describeStream, type StreamInfo } from './streamInfo'
