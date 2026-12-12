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
}

/** The session as the UI uses it. #11 provides the signaling-backed implementation. */
export interface Session {
  snapshot(): SessionSnapshot
  /** Calls the listener on every change; returns an unsubscribe function. */
  onChange(listener: (snapshot: SessionSnapshot) => void): () => void
  leave(): void
}

/** The lobby suggests checking signaling after this long without a peer. */
export const PEER_HINT_AFTER_MS = 20_000

export function peerHintDue(waitingSince: number | null, now: number): boolean {
  return waitingSince !== null && now - waitingSince >= PEER_HINT_AFTER_MS
}

/**
 * Placeholder session until signaling exists (#11): joins at once, then waits for a peer that
 * never comes. Keeps the UI honest about what works today.
 */
export function createLocalSession(code: string, schedule = setTimeout): Session {
  let state: SessionSnapshot = { code, status: 'joining', peerSharing: null, peerLeftAt: null }
  const listeners = new Set<(s: SessionSnapshot) => void>()
  let left = false

  schedule(() => {
    if (left) return
    state = { ...state, status: 'waiting' }
    for (const listener of listeners) listener(state)
  }, 600)

  return {
    snapshot: () => state,
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    leave() {
      left = true
      listeners.clear()
    },
  }
}
