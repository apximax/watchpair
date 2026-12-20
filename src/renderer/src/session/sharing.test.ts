import { describe, expect, it, vi } from 'vitest'
import type { Signaling, SignalingData, SignalingRoom } from '../signaling'
import { createSignalingSession, parseShareMessage } from './signalingSession'

/** A fake MediaStream with one video and one audio track that records stop() and 'ended'. */
function fakeStream(name: string) {
  const ended: (() => void)[] = []
  const track = (kind: string) => ({
    kind,
    stop: vi.fn(),
    addEventListener: (type: string, fn: () => void) => type === 'ended' && ended.push(fn),
  })
  const video = track('video')
  const audio = track('audio')
  return {
    name,
    getTracks: () => [video, audio],
    getVideoTracks: () => [video],
    getAudioTracks: () => [audio],
    video,
    audio,
    endVideo: () => ended.forEach((fn) => fn()),
  } as unknown as MediaStream & {
    name: string
    video: { stop: ReturnType<typeof vi.fn> }
    endVideo: () => void
  }
}

/** Two rooms wired to each other: messages and streams sent in one arrive in the other. */
function network() {
  type Side = {
    join: Set<(id: string) => void>
    leave: Set<(id: string) => void>
    message: Map<string, Set<(d: SignalingData, id: string) => void>>
    stream: Set<(s: MediaStream, id: string) => void>
    added: MediaStream[]
    removed: MediaStream[]
    connection?: RTCPeerConnection
  }
  const side = (): Side => ({
    join: new Set(),
    leave: new Set(),
    message: new Map(),
    stream: new Set(),
    added: [],
    removed: [],
  })
  const sides = { a: side(), b: side() }
  const other = (k: 'a' | 'b') => sides[k === 'a' ? 'b' : 'a']
  const sub = <T>(set: Set<T>, fn: T) => (set.add(fn), () => void set.delete(fn))
  const room = (k: 'a' | 'b'): SignalingRoom => ({
    ready: () => Promise.resolve(),
    onPeerJoin: (fn) => sub(sides[k].join, fn),
    onPeerLeave: (fn) => sub(sides[k].leave, fn),
    onError: () => () => {},
    send: async (channel, data) => {
      other(k)
        .message.get(channel)
        ?.forEach((fn) => fn(data, k))
    },
    onMessage: (channel, fn) => {
      const set = sides[k].message.get(channel) ?? new Set()
      sides[k].message.set(channel, set)
      return sub(set, fn)
    },
    addStream: async (stream) => {
      sides[k].added.push(stream)
      other(k).stream.forEach((fn) => fn(stream, k))
    },
    removeStream: (stream) => void sides[k].removed.push(stream),
    onPeerStream: (fn) => sub(sides[k].stream, fn),
    connection: () => sides[k].connection ?? null,
    leave: async () => {},
  })
  const signaling = (k: 'a' | 'b'): Signaling => ({ name: 'nostr', join: () => room(k) })
  return {
    sides,
    signaling,
    connect: () => {
      sides.a.join.forEach((fn) => fn('b'))
      sides.b.join.forEach((fn) => fn('a'))
    },
    bLeaves: () => sides.a.leave.forEach((fn) => fn('b')),
    /** Delivers b's message to a later, to simulate crossing messages. */
    holdMessages: () => {
      const held: (() => void)[] = []
      for (const [k, s] of Object.entries(sides) as ['a' | 'b', Side][]) {
        const set = s.message.get('share')
        if (!set) continue
        const real = [...set]
        set.clear()
        set.add((d, id) => held.push(() => real.forEach((fn) => fn(d, id))))
        void k
      }
      return () => held.splice(0).forEach((fn) => fn())
    },
  }
}

const pair = (nonces: { a?: number; b?: number } = {}) => {
  const net = network()
  const a = createSignalingSession(
    'K7QM-9XHP-2RTD',
    net.signaling('a'),
    Date.now,
    () => nonces.a ?? 1,
  )
  const b = createSignalingSession(
    'K7QM-9XHP-2RTD',
    net.signaling('b'),
    Date.now,
    () => nonces.b ?? 2,
  )
  return { net, a, b }
}

describe('parseShareMessage', () => {
  it('accepts start and stop and rejects anything else', () => {
    expect(parseShareMessage({ type: 'start', source: 'VLC', nonce: 3 })).toEqual({
      type: 'start',
      source: 'VLC',
      nonce: 3,
    })
    expect(parseShareMessage({ type: 'stop' })).toEqual({ type: 'stop' })
    for (const bad of [
      null,
      'start',
      [],
      { type: 'start' },
      { type: 'start', source: 1, nonce: 1 },
    ]) {
      expect(parseShareMessage(bad as SignalingData)).toBeNull()
    }
  })
})

describe('sharing', () => {
  it('sends the stream and the source name to a connected peer', () => {
    const { net, a, b } = pair()
    net.connect()
    const stream = fakeStream('screen')
    expect(a.startSharing(stream, 'LG UltraFine')).toBe(true)
    expect(a.snapshot().localSharing).toMatchObject({ sourceName: 'LG UltraFine', live: true })
    expect(b.snapshot().peerSharing).toEqual({ sourceName: 'LG UltraFine', stream, paused: false })
  })

  it('applies the encoder settings to the shared video sender', async () => {
    const { net, a } = pair()
    const stream = fakeStream('screen')
    const sender = {
      track: stream.video,
      getParameters: () => ({ transactionId: 't', encodings: [{}] }),
      setParameters: vi.fn(async () => {}),
    }
    net.sides.a.connection = {
      signalingState: 'stable',
      getSenders: () => [sender],
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as RTCPeerConnection
    net.connect()
    a.startSharing(stream, 'VLC')
    await new Promise((r) => setTimeout(r, 0))
    expect(sender.setParameters).toHaveBeenCalledWith(
      expect.objectContaining({
        degradationPreference: 'maintain-framerate',
        encodings: [expect.objectContaining({ maxBitrate: 25_000_000, maxFramerate: 60 })],
      }),
    )
    expect((stream.video as unknown as { contentHint: string }).contentHint).toBe('motion')
  })

  it('waits for the peer, then shares on join ("share when peer joins")', () => {
    const { net, a, b } = pair()
    const stream = fakeStream('screen')
    a.startSharing(stream, 'VLC')
    expect(a.snapshot().localSharing?.live).toBe(false)
    expect(net.sides.a.added).toEqual([])
    net.connect()
    expect(a.snapshot().localSharing?.live).toBe(true)
    expect(b.snapshot().peerSharing?.sourceName).toBe('VLC')
    expect(b.snapshot().peerSharing?.stream).toBe(stream)
  })

  it('refuses a second share while the peer shares, and stops the offered capture', () => {
    const { net, a, b } = pair()
    net.connect()
    a.startSharing(fakeStream('a'), 'A')
    const mine = fakeStream('b')
    expect(b.startSharing(mine, 'B')).toBe(false)
    expect(mine.video.stop).toHaveBeenCalled()
    expect(b.snapshot().localSharing).toBeNull()
  })

  it.each([
    ['a', { a: 1, b: 2 }],
    ['b', { a: 9, b: 4 }],
  ] as const)(
    'resolves a simultaneous start: lower nonce (%s) wins on both sides',
    (winner, nonces) => {
      const { net, a, b } = pair(nonces)
      net.connect()
      const release = net.holdMessages()
      const sa = fakeStream('a')
      const sb = fakeStream('b')
      a.startSharing(sa, 'A')
      b.startSharing(sb, 'B')
      release()
      const [win, lose, loseStream] = winner === 'a' ? [a, b, sb] : [b, a, sa]
      expect(win.snapshot().localSharing).not.toBeNull()
      expect(win.snapshot().peerSharing).toBeNull()
      expect(lose.snapshot().localSharing).toBeNull()
      expect(lose.snapshot().notice).toBe('peer-shared-first')
      expect(lose.snapshot().peerSharing?.sourceName).toBe(winner === 'a' ? 'A' : 'B')
      expect(loseStream.video.stop).toHaveBeenCalled()
    },
  )

  it('stop ends the share on both sides and stops the capture', () => {
    const { net, a, b } = pair()
    net.connect()
    const stream = fakeStream('screen')
    a.startSharing(stream, 'A')
    a.stopSharing()
    expect(a.snapshot().localSharing).toBeNull()
    expect(b.snapshot().peerSharing).toBeNull()
    expect(net.sides.a.removed).toEqual([stream])
    expect(stream.video.stop).toHaveBeenCalled()
  })

  it('ends the share when the captured window goes away', () => {
    const { net, a, b } = pair()
    net.connect()
    const stream = fakeStream('window')
    a.startSharing(stream, 'VLC')
    stream.endVideo()
    expect(a.snapshot().localSharing).toBeNull()
    expect(b.snapshot().peerSharing).toBeNull()
  })

  it('stops our share when the peer leaves', () => {
    const { net, a } = pair()
    net.connect()
    const stream = fakeStream('screen')
    a.startSharing(stream, 'A')
    net.bLeaves()
    expect(a.snapshot()).toMatchObject({ localSharing: null, status: 'waiting' })
    expect(stream.video.stop).toHaveBeenCalled()
  })

  it('switches the source: the peer gets the new stream and name', () => {
    const { net, a, b } = pair()
    net.connect()
    const first = fakeStream('first')
    const second = fakeStream('second')
    a.startSharing(first, 'Screen')
    a.replaceSource(second, 'IINA')
    expect(first.video.stop).toHaveBeenCalled()
    expect(net.sides.a.removed).toEqual([first])
    expect(b.snapshot().peerSharing).toMatchObject({ sourceName: 'IINA', stream: second })
  })

  it('keeps a stream that arrives before its start message', () => {
    const { net, b } = pair()
    net.connect()
    const stream = fakeStream('early')
    net.sides.b.stream.forEach((fn) => fn(stream, 'a'))
    net.sides.b.message
      .get('share')
      ?.forEach((fn) => fn({ type: 'start', source: 'X', nonce: 5 }, 'a'))
    expect(b.snapshot().peerSharing?.stream).toBe(stream)
  })

  it('stop watching is local: the share stays, marked paused', () => {
    const { net, a, b } = pair()
    net.connect()
    a.startSharing(fakeStream('screen'), 'A')
    b.setWatching(false)
    expect(b.snapshot().peerSharing?.paused).toBe(true)
    expect(a.snapshot().localSharing?.live).toBe(true)
    b.setWatching(true)
    expect(b.snapshot().peerSharing?.paused).toBe(false)
  })
})
