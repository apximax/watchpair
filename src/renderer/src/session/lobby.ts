/** What the lobby (S2) shows; the session state machine (#15) will refine it. */
export type LobbyStatus = 'joining' | 'waiting' | 'connected'

/** The peer's stream as the lobby sees it; `paused` after "Stop watching" (#46). */
export interface PeerSharing {
  sourceName: string
  paused: boolean
}

export interface SessionSnapshot {
  code: string
  status: LobbyStatus
  peerSharing: PeerSharing | null
  /** Set when the peer just left; the lobby shows a short notice. */
  peerLeftAt: number | null
  /** `room-full`: we were refused (two people are in); `relay-failed`: relays unreachable. */
  error: SessionError | null
}

export type SessionError = 'room-full' | 'relay-failed'

/** The session as the UI uses it. #11 provides the signaling-backed implementation. */
export interface Session {
  snapshot(): SessionSnapshot
  /** Calls the listener on every change; returns an unsubscribe function. */
  onChange(listener: (snapshot: SessionSnapshot) => void): () => void
  /** Leaves the room; resolves once the backend has left. */
  leave(): Promise<void>
}

/** The lobby suggests checking signaling after this long without a peer. */
export const PEER_HINT_AFTER_MS = 20_000

export function peerHintDue(waitingSince: number | null, now: number): boolean {
  return waitingSince !== null && now - waitingSince >= PEER_HINT_AFTER_MS
}
