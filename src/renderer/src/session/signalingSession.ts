import type { Signaling } from '../signaling'
import type { Session, SessionSnapshot } from './lobby'

/**
 * A session over a signaling backend: joining until the room is announced, waiting until a
 * peer connects, connected while one is there. The session code is the room and its password.
 */
export function createSignalingSession(
  code: string,
  signaling: Signaling,
  now: () => number = Date.now,
): Session {
  let state: SessionSnapshot = {
    code,
    status: 'joining',
    peerSharing: null,
    peerLeftAt: null,
    error: null,
  }
  const listeners = new Set<(s: SessionSnapshot) => void>()
  const peers = new Set<string>()
  let left = false

  const update = (patch: Partial<SessionSnapshot>): void => {
    if (left) return
    state = { ...state, ...patch }
    for (const listener of listeners) listener(state)
  }

  const room = signaling.join(code)
  void room.ready().then(
    () => {
      if (state.status === 'joining') update({ status: peers.size > 0 ? 'connected' : 'waiting' })
    },
    () => update({ error: 'relay-failed' }),
  )
  room.onPeerJoin((peerId) => {
    peers.add(peerId)
    update({ status: 'connected', error: null })
  })
  room.onPeerLeave((peerId) => {
    if (!peers.delete(peerId)) return
    if (peers.size === 0) update({ status: 'waiting', peerSharing: null, peerLeftAt: now() })
  })
  room.onError((error) => {
    if (error.kind === 'room-full') update({ error: 'room-full' })
    else if (error.kind === 'relay-failed') update({ error: 'relay-failed' })
    else console.warn(`signaling (${signaling.name}): ${error.message}`)
  })

  return {
    snapshot: () => state,
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    leave() {
      left = true
      listeners.clear()
      return room.leave()
    },
  }
}
