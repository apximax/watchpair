/** A peak above this counts as real sound; a missing audio permission yields exact zeros. */
export const SIGNAL_THRESHOLD = 1e-4

/** How long capture may run without any sound before we warn. */
export const SILENCE_WARNING_MS = 5000

/**
 * - `waiting`: capture just started, no sound yet;
 * - `active`: sound has been seen (quiet scenes later don't change this);
 * - `silent`: no sound at all since start for SILENCE_WARNING_MS: maybe nothing plays, maybe
 *   audio isn't captured (macOS gives silent tracks without an error when permission is missing);
 * - `ended`: the audio track stopped.
 */
export type AudioActivityStatus = 'waiting' | 'active' | 'silent' | 'ended'

export interface AudioActivity {
  status: AudioActivityStatus
  startedAt: number
  signalSeen: boolean
}

export function initialAudioActivity(now: number): AudioActivity {
  return { status: 'waiting', startedAt: now, signalSeen: false }
}

/** Advances the state with a new level reading (peak = max |sample|) or the track's end. */
export function nextAudioActivity(
  state: AudioActivity,
  reading: { now: number; peak: number; ended: boolean },
): AudioActivity {
  if (state.status === 'ended' || reading.ended) return { ...state, status: 'ended' }

  const signalSeen = state.signalSeen || reading.peak > SIGNAL_THRESHOLD
  if (signalSeen) return { ...state, signalSeen, status: 'active' }

  const silentTooLong = reading.now - state.startedAt >= SILENCE_WARNING_MS
  return { ...state, status: silentTooLong ? 'silent' : 'waiting' }
}
