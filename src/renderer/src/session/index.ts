// session: session codes, the 2-peer limit, streamer/viewer roles, connection state and reconnect. See ARCHITECTURE.md.
export {
  extractSessionCode,
  formatCodeInput,
  formatSessionCode,
  generateSessionCode,
  invalidCodeHint,
  type CodeProblem,
  normalizeSessionCode,
  SESSION_CODE_ALPHABET,
  SESSION_CODE_LENGTH,
} from './code'
export {
  PEER_HINT_AFTER_MS,
  peerHintDue,
  type LocalSharing,
  type PeerSharing,
  type SessionError,
  type SessionNotice,
  type Session,
  type SessionSnapshot,
} from './lobby'
export { createSignalingSession } from './signalingSession'
export { isPeerPresent, nextStatus, type SessionStatus, type StatusEvent } from './status'
