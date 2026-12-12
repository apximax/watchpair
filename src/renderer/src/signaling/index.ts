// signaling: the Signaling interface and its implementations (nostr, mqtt, manual). See ARCHITECTURE.md.
// Nothing outside this folder imports Trystero.
export { APP_ID, MAX_USERS, NOSTR_RELAYS, STUN_SERVERS } from './config'
export { createNostrSignaling } from './nostr'
export type {
  Signaling,
  SignalingData,
  SignalingError,
  SignalingName,
  SignalingRoom,
  Unsubscribe,
} from './types'
