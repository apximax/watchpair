import { describe, expect, it } from 'vitest'
import { isPeerPresent, nextStatus, type SessionStatus, type StatusEvent } from './status'

const conn = (state: RTCPeerConnectionState): StatusEvent => ({ type: 'connection', state })

describe('nextStatus', () => {
  it.each<[SessionStatus, StatusEvent, SessionStatus]>([
    ['joining', { type: 'ready' }, 'waiting'],
    ['waiting', { type: 'ready' }, 'waiting'],
    ['joining', { type: 'peer-joined' }, 'connected'],
    ['waiting', { type: 'peer-joined' }, 'connected'],
    ['disconnected', { type: 'peer-joined' }, 'connected'],
    ['connected', conn('disconnected'), 'reconnecting'],
    ['reconnecting', conn('connected'), 'connected'],
    ['connected', conn('failed'), 'disconnected'],
    ['reconnecting', conn('failed'), 'disconnected'],
    ['reconnecting', conn('closed'), 'disconnected'],
    ['connected', { type: 'peer-left', peersLeft: 0 }, 'waiting'],
    ['reconnecting', { type: 'peer-left', peersLeft: 0 }, 'waiting'],
    ['disconnected', { type: 'peer-left', peersLeft: 0 }, 'waiting'],
    ['connected', { type: 'peer-left', peersLeft: 1 }, 'connected'],
  ])('%s + %o → %s', (from, event, to) => {
    expect(nextStatus(from, event)).toBe(to)
  })

  it.each<[SessionStatus, StatusEvent]>([
    ['waiting', conn('disconnected')],
    ['joining', conn('failed')],
    ['connected', conn('connecting')],
    ['connected', conn('connected')],
    ['disconnected', conn('connected')],
  ])('ignores %s + %o', (from, event) => {
    expect(nextStatus(from, event)).toBe(from)
  })
})

describe('isPeerPresent', () => {
  it('is true while a peer is connected or its connection is in trouble', () => {
    expect(
      ['connected', 'reconnecting', 'disconnected'].every((s) => isPeerPresent(s as SessionStatus)),
    ).toBe(true)
    expect(isPeerPresent('waiting')).toBe(false)
    expect(isPeerPresent('joining')).toBe(false)
  })
})
