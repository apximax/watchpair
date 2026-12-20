import {
  joinRoom as trysteroJoinRoom,
  type NostrRoomConfig,
  type Room,
  type RoomError,
} from 'trystero'
import { normalizeSessionCode } from '../session/code'
import { APP_ID, MAX_USERS, NOSTR_RELAYS, STUN_SERVERS } from './config'
import { codecPreferringPeerConnection } from './peerConnection'
import type { Signaling, SignalingData, SignalingError, SignalingRoom } from './types'

type JoinRoom = (config: NostrRoomConfig, roomId: string) => Room

/** Signaling over public Nostr relays with Trystero. The joiner is injectable for tests. */
export function createNostrSignaling(joinRoom: JoinRoom = trysteroJoinRoom): Signaling {
  return {
    name: 'nostr',
    join(code) {
      const id = normalizeSessionCode(code)
      if (!id) throw new Error('Invalid session code')
      const room = joinRoom(
        {
          appId: APP_ID,
          password: id,
          maxUsers: MAX_USERS,
          rtcConfig: { iceServers: STUN_SERVERS },
          // Hardware H.264 first for the shared video (#18).
          rtcPolyfill: codecPreferringPeerConnection(),
          relayConfig: { urls: NOSTR_RELAYS },
        },
        id,
      )
      return wrapRoom(room)
    },
  }
}

function wrapRoom(room: Room): SignalingRoom {
  const actions = new Map<string, ReturnType<typeof makeAction>>()
  const makeAction = (channel: string) => room.makeAction<SignalingData>(channel)
  const action = (channel: string): ReturnType<typeof makeAction> => {
    let found = actions.get(channel)
    if (!found) {
      found = makeAction(channel)
      actions.set(channel, found)
    }
    return found
  }

  return {
    ready: () => room.ready,
    onPeerJoin: (listener) => room.onPeerJoin(({ peerId }) => listener(peerId)),
    onPeerLeave: (listener) => room.onPeerLeave(({ peerId }) => listener(peerId)),
    onError: (listener) =>
      room.onError((error) => {
        // Trystero can report room-full while seated; we were refused only if we have no peers.
        if (error.code === 'room-full' && Object.keys(room.getPeers()).length > 0) return
        listener(toSignalingError(error))
      }),
    send: (channel, data, peerId) =>
      action(channel).send(data, peerId ? { target: peerId } : undefined),
    onMessage: (channel, listener) =>
      action(channel).onMessage((data, context) => listener(data, context.peerId)),
    addStream: (stream, peerId) => room.addStream(stream, peerId ? { target: peerId } : undefined),
    removeStream: (stream, peerId) =>
      room.removeStream(stream, peerId ? { target: peerId } : undefined),
    onPeerStream: (listener) => room.onPeerStream((stream, { peerId }) => listener(stream, peerId)),
    connection: (peerId) => room.getPeers()[peerId]?.connection ?? null,
    leave: () => room.leave(),
  }
}

export function toSignalingError(error: RoomError): SignalingError {
  switch (error.code) {
    case 'room-full':
      return { kind: 'room-full', message: error.message }
    case 'relay-failed':
      return { kind: 'relay-failed', message: error.message }
    case 'peer-connect-failed':
    case 'handshake-failed':
      return { kind: 'connect-failed', message: error.message }
    default:
      return { kind: 'other', message: `${error.code}: ${error.message}` }
  }
}
