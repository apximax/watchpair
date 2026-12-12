import { describe, expect, it } from 'vitest'
import type { SessionSnapshot } from '../session'
import { resolveView, type Screen } from './view'

const base: SessionSnapshot = {
  code: 'K7QM-9XHP-2RTD',
  status: 'connected',
  peerSharing: null,
  peerLeftAt: null,
  error: null,
  localSharing: null,
  notice: null,
  noticeAt: null,
}
const stream = {} as MediaStream
const lobby: Screen = { name: 'lobby' }
const choose: Screen = { name: 'choose', autoPickLast: false, change: false }
const change: Screen = { name: 'choose', autoPickLast: false, change: true }

describe('resolveView', () => {
  it('shows the start screen without a session', () => {
    expect(resolveView({ name: 'start' }, null)).toBe('start')
  })

  it('follows navigation when nobody shares', () => {
    expect(resolveView(lobby, base)).toBe('lobby')
    expect(resolveView(choose, base)).toBe('choose')
    expect(resolveView({ name: 'start' }, base)).toBe('lobby')
  })

  it('shows our share, or its source picker while changing it', () => {
    const sharing = { ...base, localSharing: { sourceName: 'A', stream, live: true } }
    expect(resolveView(lobby, sharing)).toBe('sharing')
    expect(resolveView(choose, sharing)).toBe('sharing')
    expect(resolveView(change, sharing)).toBe('choose')
  })

  it('shows the peer share unless we stopped watching', () => {
    const peer = { ...base, peerSharing: { sourceName: 'B', stream, paused: false } }
    expect(resolveView(lobby, peer)).toBe('viewer')
    expect(resolveView(choose, peer)).toBe('viewer')
    expect(
      resolveView(lobby, { ...peer, peerSharing: { ...peer.peerSharing, paused: true } }),
    ).toBe('lobby')
  })

  it('shows the full-session screen when we were refused', () => {
    expect(resolveView(lobby, { ...base, status: 'waiting', error: 'room-full' })).toBe('full')
    expect(resolveView(choose, { ...base, error: 'room-full' })).toBe('full')
  })
})
