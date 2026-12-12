import { describe, expect, it } from 'vitest'
import {
  initialAudioActivity,
  nextAudioActivity,
  SIGNAL_THRESHOLD,
  SILENCE_WARNING_MS,
  type AudioActivity,
} from './audioActivity'

const quiet = (now: number) => ({ now, peak: 0, ended: false })
const loud = (now: number) => ({ now, peak: 0.3, ended: false })
const run = (readings: Parameters<typeof nextAudioActivity>[1][]): AudioActivity =>
  readings.reduce(nextAudioActivity, initialAudioActivity(0))

describe('nextAudioActivity', () => {
  it('waits before the silence timeout', () => {
    expect(run([quiet(1000), quiet(SILENCE_WARNING_MS - 1)]).status).toBe('waiting')
  })

  it('becomes silent after the timeout without any sound', () => {
    expect(run([quiet(1000), quiet(SILENCE_WARNING_MS)]).status).toBe('silent')
  })

  it('becomes active on the first sound', () => {
    expect(run([quiet(250), loud(500)])).toMatchObject({ status: 'active', signalSeen: true })
  })

  it('recovers from silent when sound appears', () => {
    expect(run([quiet(SILENCE_WARNING_MS + 1000), loud(SILENCE_WARNING_MS + 2000)]).status).toBe(
      'active',
    )
  })

  it('stays active through later quiet scenes', () => {
    expect(run([loud(500), quiet(SILENCE_WARNING_MS * 10)]).status).toBe('active')
  })

  it('ignores peaks at or below the threshold', () => {
    const state = run([{ now: SILENCE_WARNING_MS, peak: SIGNAL_THRESHOLD, ended: false }])
    expect(state).toMatchObject({ status: 'silent', signalSeen: false })
  })

  it('ends when the track ends and stays ended', () => {
    const ended = run([loud(500), { now: 600, peak: 0, ended: true }])
    expect(ended.status).toBe('ended')
    expect(nextAudioActivity(ended, loud(700)).status).toBe('ended')
  })
})
