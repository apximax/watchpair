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
export { litSegments, METER_FLOOR_DB, peakToPercent } from './level'
export { appAudioDetail, startCapture, stopCapture, SYSTEM_AUDIO_CONSTRAINTS } from './capture'
export { describeStream, formatAudio, type AudioFormat, type StreamInfo } from './streamInfo'
