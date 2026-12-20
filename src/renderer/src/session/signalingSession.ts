import { applyEncoderSettings } from '../media'
import type { Signaling, SignalingData } from '../signaling'
import type { LocalSharing, Session, SessionSnapshot } from './lobby'
import { nextStatus, type StatusEvent } from './status'

/** Control channel for the sharing protocol (Trystero action names are short). */
const SHARE_CHANNEL = 'share'

/**
 * Sharing protocol on SHARE_CHANNEL:
 * - `{ type: 'start', source, nonce }`: the sender shares `source`; its stream follows as media;
 * - `{ type: 'stop' }`: the sender's share ended.
 * Only one person shares at a time. If both start at once, each side sees the other's `start`
 * while sharing; the lower nonce wins on both sides, the other stops ("peer shared first").
 */
export type ShareMessage = { type: 'start'; source: string; nonce: number } | { type: 'stop' }

export function parseShareMessage(data: SignalingData): ShareMessage | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null
  if (data['type'] === 'stop') return { type: 'stop' }
  if (
    data['type'] === 'start' &&
    typeof data['source'] === 'string' &&
    typeof data['nonce'] === 'number'
  ) {
    return { type: 'start', source: data['source'], nonce: data['nonce'] }
  }
  return null
}

const randomNonce = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0

function stopTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}

/**
 * A session over a signaling backend: joining until the room is announced, waiting until a
 * peer connects, connected while one is there. The session code is the room and its password.
 */
export function createSignalingSession(
  code: string,
  signaling: Signaling,
  now: () => number = Date.now,
  nonce: () => number = randomNonce,
): Session {
  let state: SessionSnapshot = {
    code,
    status: 'joining',
    peerSharing: null,
    peerLeftAt: null,
    error: null,
    localSharing: null,
    notice: null,
    noticeAt: null,
  }
  const listeners = new Set<(s: SessionSnapshot) => void>()
  const peers = new Set<string>()
  let left = false
  /** Our share's nonce for the simultaneous-start rule. */
  let localNonce = 0
  /** A peer stream that arrived before its `start` message. */
  let pendingPeerStream: MediaStream | null = null

  const update = (patch: Partial<SessionSnapshot>): void => {
    if (left) return
    state = { ...state, ...patch }
    for (const listener of listeners) listener(state)
  }

  /** Feeds the state machine; other fields can change in the same update. */
  const step = (event: StatusEvent, patch: Partial<SessionSnapshot> = {}): void =>
    update({ ...patch, status: nextStatus(state.status, event) })

  /** Per-peer listeners on the WebRTC connection (disconnected → reconnecting, failed → …). */
  const unwatch = new Map<string, () => void>()
  const watchConnection = (peerId: string): void => {
    const connection = room.connection(peerId)
    if (!connection || unwatch.has(peerId)) return
    const onChange = (): void => step({ type: 'connection', state: connection.connectionState })
    connection.addEventListener('connectionstatechange', onChange)
    unwatch.set(peerId, () => connection.removeEventListener('connectionstatechange', onChange))
  }

  const room = signaling.join(code)

  const send = (message: ShareMessage, peerId?: string): void => {
    room.send(SHARE_CHANNEL, message, peerId).catch(() => {})
  }

  /** Sends our share (stream + start) to one peer or all. */
  const announce = (share: LocalSharing, peerId?: string): void => {
    room
      .addStream(share.stream, peerId)
      .then(() => configureEncoder(share.stream, peerId))
      .catch(() => {})
    send({ type: 'start', source: share.sourceName, nonce: localNonce }, peerId)
  }

  /** Stops pending encoder-settings retries of the current share. */
  const encoderRetries = new Set<() => void>()
  const stopEncoderRetries = (): void => {
    for (const stop of encoderRetries) stop()
    encoderRetries.clear()
  }

  /** Quality settings (bitrate, fps, degradation, content hint) on the senders of our share. */
  const configureEncoder = (stream: MediaStream, peerId?: string): void => {
    if (state.localSharing?.stream !== stream) return
    for (const id of peerId ? [peerId] : [...peers]) {
      const connection = room.connection(id)
      if (connection) encoderRetries.add(applyEncoderSettings(connection, stream))
    }
  }

  /** Ends our share; `tell` the peer unless it already knows. */
  const endLocal = (tell: boolean, patch: Partial<SessionSnapshot> = {}): void => {
    const share = state.localSharing
    if (!share) return
    if (share.live) {
      room.removeStream(share.stream)
      if (tell) send({ type: 'stop' })
    }
    stopEncoderRetries()
    stopTracks(share.stream)
    update({ localSharing: null, ...patch })
  }

  void room.ready().then(
    () => step({ type: 'ready' }),
    () => update({ error: 'relay-failed' }),
  )

  room.onPeerJoin((peerId) => {
    peers.add(peerId)
    watchConnection(peerId)
    const share = state.localSharing
    if (share) {
      // "Share when peer joins": the waiting share goes out now.
      announce(share, peerId)
      step({ type: 'peer-joined' }, { error: null, localSharing: { ...share, live: true } })
    } else {
      step({ type: 'peer-joined' }, { error: null })
    }
  })

  room.onPeerLeave((peerId) => {
    if (!peers.delete(peerId)) return
    unwatch.get(peerId)?.()
    unwatch.delete(peerId)
    if (peers.size > 0) return
    pendingPeerStream = null
    // Our share stops with the peer gone (they can't watch it any more).
    endLocal(false)
    step({ type: 'peer-left', peersLeft: 0 }, { peerSharing: null, peerLeftAt: now() })
  })

  room.onError((error) => {
    if (error.kind === 'room-full') update({ error: 'room-full' })
    else if (error.kind === 'relay-failed') update({ error: 'relay-failed' })
    else console.warn(`signaling (${signaling.name}): ${error.message}`)
  })

  room.onMessage(SHARE_CHANNEL, (data) => {
    const message = parseShareMessage(data)
    if (!message) return
    if (message.type === 'stop') {
      pendingPeerStream = null
      update({ peerSharing: null })
      return
    }
    if (state.localSharing) {
      // Both started: the lower nonce wins on both sides.
      if (localNonce < message.nonce) return
      endLocal(true, { notice: 'peer-shared-first', noticeAt: now() })
    }
    const stream = state.peerSharing?.stream ?? pendingPeerStream
    pendingPeerStream = null
    update({
      peerSharing: {
        sourceName: message.source,
        stream,
        paused: state.peerSharing?.paused ?? false,
      },
    })
  })

  room.onPeerStream((stream) => {
    if (state.peerSharing) update({ peerSharing: { ...state.peerSharing, stream } })
    else pendingPeerStream = stream
  })

  return {
    snapshot: () => state,
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    leave() {
      endLocal(true)
      for (const stop of unwatch.values()) stop()
      left = true
      listeners.clear()
      return room.leave()
    },
    startSharing(stream, sourceName) {
      if (state.peerSharing || state.localSharing) {
        stopTracks(stream)
        return false
      }
      localNonce = nonce()
      const share: LocalSharing = { sourceName, stream, live: peers.size > 0 }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        // The shared window was closed or capture stopped: end the share.
        if (state.localSharing?.stream === stream) endLocal(true)
      })
      if (share.live) announce(share)
      update({ localSharing: share, notice: null, noticeAt: null })
      return true
    },
    stopSharing() {
      endLocal(true)
    },
    replaceSource(stream, sourceName) {
      const old = state.localSharing
      if (!old) {
        stopTracks(stream)
        return
      }
      if (old.live) room.removeStream(old.stream)
      stopEncoderRetries()
      stopTracks(old.stream)
      const share: LocalSharing = { sourceName, stream, live: old.live }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (state.localSharing?.stream === stream) endLocal(true)
      })
      if (share.live) announce(share)
      update({ localSharing: share })
    },
    async getStats() {
      for (const id of peers) {
        const connection = room.connection(id)
        if (connection) return connection.getStats()
      }
      return null
    },
    signaling: signaling.name,
    setWatching(watching) {
      if (state.peerSharing) update({ peerSharing: { ...state.peerSharing, paused: !watching } })
    },
  }
}
