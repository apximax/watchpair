import { describe, expect, it, vi } from 'vitest'
import type { Signaling, SignalingError, SignalingRoom } from '../signaling'
import { createSignalingSession } from './signalingSession'

/** A stand-in for RTCPeerConnection: its state can be changed and fires connectionstatechange. */
class FakeConnection extends EventTarget {
  connectionState: RTCPeerConnectionState = 'connected'
  set(state: RTCPeerConnectionState): void {
    this.connectionState = state
    this.dispatchEvent(new Event('connectionstatechange'))
  }
}

function fakeSignaling(ready: Promise<void> = Promise.resolve()) {
  const connections = new Map<string, FakeConnection>()
  const on = <T>() => {
    const set = new Set<(v: T) => void>()
    return {
      add: (l: (v: T) => void) => {
        set.add(l)
        return () => set.delete(l)
      },
      fire: (v: T) => set.forEach((l) => l(v)),
    }
  }
  const join = on<string>()
  const leave = on<string>()
  const error = on<SignalingError>()
  const room = {
    ready: () => ready,
    onPeerJoin: join.add,
    onPeerLeave: leave.add,
    onError: error.add,
    onMessage: () => () => {},
    onPeerStream: () => () => {},
    connection: (peerId: string) => connections.get(peerId) ?? null,
    leave: vi.fn(async () => {}),
  } as unknown as SignalingRoom
  const signaling: Signaling = { name: 'nostr', join: vi.fn(() => room) }
  return { signaling, room, join, leave, error, connections }
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('createSignalingSession', () => {
  it('joins the room for the code, then waits for a peer', async () => {
    const { signaling } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    expect(signaling.join).toHaveBeenCalledWith('K7QM-9XHP-2RTD')
    expect(session.snapshot().status).toBe('joining')
    await flush()
    expect(session.snapshot().status).toBe('waiting')
  })

  it('is connected while a peer is there and notes when it leaves', async () => {
    const { signaling, join, leave } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling, () => 1234)
    const seen: string[] = []
    session.onChange((s) => seen.push(s.status))
    await flush()
    join.fire('p1')
    expect(session.snapshot().status).toBe('connected')
    leave.fire('p1')
    expect(session.snapshot()).toMatchObject({ status: 'waiting', peerLeftAt: 1234 })
    expect(seen).toEqual(['waiting', 'connected', 'waiting'])
  })

  it('stays connected if the peer joined before the room reported ready', async () => {
    const { signaling, join } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    join.fire('p1')
    await flush()
    expect(session.snapshot().status).toBe('connected')
  })

  it('ignores leave events for unknown peers', async () => {
    const { signaling, leave } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    await flush()
    leave.fire('ghost')
    expect(session.snapshot().peerLeftAt).toBeNull()
  })

  it('surfaces a full room and unreachable relays', async () => {
    const { signaling, error } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    error.fire({ kind: 'room-full', message: 'full' })
    expect(session.snapshot().error).toBe('room-full')
    error.fire({ kind: 'relay-failed', message: 'down' })
    expect(session.snapshot().error).toBe('relay-failed')
  })

  it('treats a failed ready as unreachable relays', async () => {
    const { signaling } = fakeSignaling(Promise.reject(new Error('no relays')))
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    await flush()
    expect(session.snapshot()).toMatchObject({ status: 'joining', error: 'relay-failed' })
  })

  it('leaves the room and stops notifying', async () => {
    const { signaling, room, join } = fakeSignaling()
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    const listener = vi.fn()
    session.onChange(listener)
    session.leave()
    join.fire('p1')
    await flush()
    expect(room.leave).toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })

  it('shows reconnecting while the WebRTC connection is down, and recovers', async () => {
    const { signaling, join, connections } = fakeSignaling()
    const pc = new FakeConnection()
    connections.set('p1', pc)
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling)
    await flush()
    join.fire('p1')
    pc.set('disconnected')
    expect(session.snapshot().status).toBe('reconnecting')
    pc.set('connected')
    expect(session.snapshot().status).toBe('connected')
  })

  it('shows disconnected when the connection fails, then waiting once the peer is gone', async () => {
    const { signaling, join, leave, connections } = fakeSignaling()
    const pc = new FakeConnection()
    connections.set('p1', pc)
    const session = createSignalingSession('K7QM-9XHP-2RTD', signaling, () => 77)
    await flush()
    join.fire('p1')
    pc.set('failed')
    expect(session.snapshot().status).toBe('disconnected')
    leave.fire('p1')
    expect(session.snapshot()).toMatchObject({ status: 'waiting', peerLeftAt: 77 })
    pc.set('connected') // a late event from the old connection is ignored
    expect(session.snapshot().status).toBe('waiting')
  })
})
