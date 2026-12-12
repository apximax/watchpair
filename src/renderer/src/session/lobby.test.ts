import { describe, expect, it, vi } from 'vitest'
import { createLocalSession, PEER_HINT_AFTER_MS, peerHintDue } from './lobby'

describe('peerHintDue', () => {
  it('is due after 20 s of waiting', () => {
    expect(peerHintDue(1000, 1000 + PEER_HINT_AFTER_MS - 1)).toBe(false)
    expect(peerHintDue(1000, 1000 + PEER_HINT_AFTER_MS)).toBe(true)
  })

  it('is never due while not waiting', () => {
    expect(peerHintDue(null, Number.MAX_SAFE_INTEGER)).toBe(false)
  })
})

describe('createLocalSession', () => {
  it('goes from joining to waiting and notifies listeners', () => {
    vi.useFakeTimers()
    const session = createLocalSession('K7QM-9XHP-2RTD')
    const seen: string[] = []
    session.onChange((s) => seen.push(s.status))
    expect(session.snapshot()).toMatchObject({ code: 'K7QM-9XHP-2RTD', status: 'joining' })
    vi.runAllTimers()
    expect(session.snapshot().status).toBe('waiting')
    expect(seen).toEqual(['waiting'])
    vi.useRealTimers()
  })

  it('stops after leave', () => {
    vi.useFakeTimers()
    const session = createLocalSession('K7QM-9XHP-2RTD')
    const listener = vi.fn()
    session.onChange(listener)
    session.leave()
    vi.runAllTimers()
    expect(listener).not.toHaveBeenCalled()
    expect(session.snapshot().status).toBe('joining')
    vi.useRealTimers()
  })
})
