import type { NostrRoomConfig, Room, RoomError } from 'trystero'
import { describe, expect, it, vi } from 'vitest'
import { APP_ID, MAX_USERS, NOSTR_RELAYS, STUN_SERVERS } from './config'
import { createNostrSignaling, toSignalingError } from './nostr'

type Handler = (...args: never[]) => unknown

/** A stand-in for a Trystero room that records handlers and lets tests fire them. */
function fakeRoom() {
  const handlers: Record<string, Handler[]> = {}
  const on = (name: string) =>
    vi.fn((handler: Handler) => {
      ;(handlers[name] ??= []).push(handler)
      return () => {
        handlers[name] = (handlers[name] ?? []).filter((h) => h !== handler)
      }
    })
  const fire = (name: string, ...args: unknown[]): void => {
    for (const h of handlers[name] ?? []) (h as (...a: unknown[]) => unknown)(...args)
  }
  const sent: { channel: string; data: unknown; options: unknown }[] = []
  const messageHandlers: Record<string, Handler[]> = {}
  let peers: Record<string, { connection: RTCPeerConnection | null }> = {}
  const room = {
    ready: Promise.resolve(),
    onPeerJoin: on('peerJoin'),
    onPeerLeave: on('peerLeave'),
    onError: on('error'),
    onPeerStream: on('peerStream'),
    makeAction: vi.fn((channel: string) => ({
      send: vi.fn(
        async (data: unknown, options: unknown) => void sent.push({ channel, data, options }),
      ),
      onMessage: vi.fn((handler: Handler) => {
        ;(messageHandlers[channel] ??= []).push(handler)
        return () => {}
      }),
    })),
    addStream: vi.fn(async () => {}),
    removeStream: vi.fn(),
    getPeers: () => peers,
    leave: vi.fn(async () => {}),
  }
  return {
    room: room as unknown as Room,
    raw: room,
    fire,
    sent,
    message: (channel: string, data: unknown, peerId: string) =>
      (messageHandlers[channel] ?? []).forEach((h) =>
        (h as (...a: unknown[]) => unknown)(data, { peerId }),
      ),
    setPeers: (p: typeof peers) => (peers = p),
  }
}

function join(code = 'k7qm-9xhp-2rtd') {
  const fake = fakeRoom()
  const joinRoom = vi.fn<(config: NostrRoomConfig, roomId: string) => Room>(() => fake.room)
  const room = createNostrSignaling(joinRoom).join(code)
  return { fake, joinRoom, room }
}

describe('createNostrSignaling', () => {
  it('joins with the code as room id and password, two users, STUN and pinned relays', () => {
    const { joinRoom } = join()
    expect(joinRoom).toHaveBeenCalledWith(
      {
        appId: APP_ID,
        password: 'K7QM9XHP2RTD',
        maxUsers: MAX_USERS,
        rtcConfig: { iceServers: STUN_SERVERS },
        relayConfig: { urls: NOSTR_RELAYS },
      },
      'K7QM9XHP2RTD',
    )
  })

  it('rejects an invalid code', () => {
    expect(() => createNostrSignaling(vi.fn()).join('nope')).toThrow('Invalid session code')
  })

  it('maps peer join and leave to peer ids, with unsubscribe', () => {
    const { fake, room } = join()
    const joined = vi.fn()
    const off = room.onPeerJoin(joined)
    room.onPeerLeave((id) => joined(`left:${id}`))
    fake.fire('peerJoin', { peerId: 'p1', userId: 'u1' })
    fake.fire('peerLeave', { peerId: 'p1', userId: 'u1' })
    off()
    fake.fire('peerJoin', { peerId: 'p2', userId: 'u2' })
    expect(joined.mock.calls).toEqual([['p1'], ['left:p1']])
  })

  it('reports room-full only when we have no peers', () => {
    const { fake, room } = join()
    const errors = vi.fn()
    room.onError(errors)
    fake.setPeers({ p1: { connection: null } })
    fake.fire('error', { code: 'room-full', message: 'full', peerId: 'p3' })
    expect(errors).not.toHaveBeenCalled()
    fake.setPeers({})
    fake.fire('error', { code: 'room-full', message: 'full', peerId: 'p1' })
    expect(errors).toHaveBeenCalledWith({ kind: 'room-full', message: 'full' })
  })

  it('sends and receives control messages on named channels', async () => {
    const { fake, room } = join()
    const got = vi.fn()
    room.onMessage('share', got)
    await room.send('share', { source: 'VLC' })
    await room.send('share', { stop: true }, 'p1')
    fake.message('share', { source: 'IINA' }, 'p1')
    expect(fake.sent).toEqual([
      { channel: 'share', data: { source: 'VLC' }, options: undefined },
      { channel: 'share', data: { stop: true }, options: { target: 'p1' } },
    ])
    expect(got).toHaveBeenCalledWith({ source: 'IINA' }, 'p1')
    expect(fake.raw.makeAction).toHaveBeenCalledTimes(1) // one action per channel
  })

  it('passes streams through and exposes the peer connection', async () => {
    const { fake, room } = join()
    const stream = {} as MediaStream
    await room.addStream(stream, 'p1')
    room.removeStream(stream)
    expect(fake.raw.addStream).toHaveBeenCalledWith(stream, { target: 'p1' })
    expect(fake.raw.removeStream).toHaveBeenCalledWith(stream, undefined)
    const got = vi.fn()
    room.onPeerStream(got)
    fake.fire('peerStream', stream, { peerId: 'p1' })
    expect(got).toHaveBeenCalledWith(stream, 'p1')
    const pc = {} as RTCPeerConnection
    fake.setPeers({ p1: { connection: pc } })
    expect(room.connection('p1')).toBe(pc)
    expect(room.connection('p2')).toBeNull()
  })

  it('leaves the room', async () => {
    const { fake, room } = join()
    await room.leave()
    expect(fake.raw.leave).toHaveBeenCalled()
  })
})

describe('toSignalingError', () => {
  const base = { message: 'm', appId: APP_ID, roomId: 'r' }
  it('maps Trystero error codes', () => {
    expect(toSignalingError({ ...base, code: 'relay-failed' }).kind).toBe('relay-failed')
    expect(
      toSignalingError({ ...base, code: 'peer-connect-failed', peerId: 'p', turnConfigured: false })
        .kind,
    ).toBe('connect-failed')
    expect(toSignalingError({ ...base, code: 'peer-error', peerId: 'p' } as RoomError)).toEqual({
      kind: 'other',
      message: 'peer-error: m',
    })
  })
})
