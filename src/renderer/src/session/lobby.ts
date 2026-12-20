import type { SignalingName } from '../signaling'
import type { SessionStatus } from './status'

/** The peer's share. `paused`: we pressed "Stop watching" (local now; #46 pauses the sender). */
export interface PeerSharing {
  sourceName: string
  paused: boolean
  /** The received stream; null until the media arrives. */
  stream: MediaStream | null
}

/** Our own share. `live`: sent to the peer; false while waiting for one ("share when peer joins"). */
export interface LocalSharing {
  sourceName: string
  stream: MediaStream
  live: boolean
}

/** One-off notices: our share lost a simultaneous start. */
export type SessionNotice = 'peer-shared-first'

export interface SessionSnapshot {
  code: string
  status: SessionStatus
  peerSharing: PeerSharing | null
  /** Set when the peer just left; the lobby shows a short notice. */
  peerLeftAt: number | null
  /** `room-full`: we were refused (two people are in); `relay-failed`: relays unreachable. */
  error: SessionError | null
  localSharing: LocalSharing | null
  notice: SessionNotice | null
  noticeAt: number | null
}

export type SessionError = 'room-full' | 'relay-failed'

/** The session as the UI uses it. #11 provides the signaling-backed implementation. */
export interface Session {
  snapshot(): SessionSnapshot
  /** Calls the listener on every change; returns an unsubscribe function. */
  onChange(listener: (snapshot: SessionSnapshot) => void): () => void
  /** Leaves the room; resolves once the backend has left. */
  leave(): Promise<void>
  /**
   * Shares a captured stream; the session owns it from now on and stops it when the share ends.
   * Refused (false, stream stopped) while the peer is sharing.
   */
  startSharing(stream: MediaStream, sourceName: string): boolean
  /** Ends our share on both sides. */
  stopSharing(): void
  /** Switches our share to another captured stream. */
  replaceSource(stream: MediaStream, sourceName: string): void
  /** "Stop watching" / "Watch" for the peer's share. */
  setWatching(watching: boolean): void
  /** WebRTC stats of the connection to the peer, or null without a direct connection. */
  getStats(): Promise<RTCStatsReport | null>
  /** The signaling backend in use (shown in the stats). */
  readonly signaling: SignalingName
}

/** The lobby suggests checking signaling after this long without a peer. */
export const PEER_HINT_AFTER_MS = 20_000

export function peerHintDue(waitingSince: number | null, now: number): boolean {
  return waitingSince !== null && now - waitingSince >= PEER_HINT_AFTER_MS
}
