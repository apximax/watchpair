import { describe, expect, it } from 'vitest'
import { PEER_HINT_AFTER_MS, peerHintDue } from './lobby'

describe('peerHintDue', () => {
  it('is due after 20 s of waiting', () => {
    expect(peerHintDue(1000, 1000 + PEER_HINT_AFTER_MS - 1)).toBe(false)
    expect(peerHintDue(1000, 1000 + PEER_HINT_AFTER_MS)).toBe(true)
  })

  it('is never due while not waiting', () => {
    expect(peerHintDue(null, Number.MAX_SAFE_INTEGER)).toBe(false)
  })
})
