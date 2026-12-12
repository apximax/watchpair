/**
 * The session's connection state machine (screen map S9):
 *
 *   joining ──ready──▶ waiting ──peer-joined──▶ connected ◀──connection: connected──┐
 *                         ▲                         │                               │
 *                         │                 connection: disconnected                │
 *                   peer-left (none left)           ▼                               │
 *                         │                    reconnecting ────────────────────────┘
 *                         │                         │
 *                         └──── disconnected ◀── connection: failed / closed
 *
 * Retrying and the 30 s limit are #24; here a broken connection is only shown.
 */
export type SessionStatus = 'joining' | 'waiting' | 'connected' | 'reconnecting' | 'disconnected'

export type StatusEvent =
  | { type: 'ready' }
  | { type: 'peer-joined' }
  | { type: 'peer-left'; peersLeft: number }
  | { type: 'connection'; state: RTCPeerConnectionState }

export function nextStatus(status: SessionStatus, event: StatusEvent): SessionStatus {
  switch (event.type) {
    case 'ready':
      return status === 'joining' ? 'waiting' : status
    case 'peer-joined':
      return 'connected'
    case 'peer-left':
      return event.peersLeft === 0 ? 'waiting' : status
    case 'connection':
      if (status === 'connected' && event.state === 'disconnected') return 'reconnecting'
      if (status === 'reconnecting' && event.state === 'connected') return 'connected'
      if (
        (status === 'connected' || status === 'reconnecting') &&
        (event.state === 'failed' || event.state === 'closed')
      ) {
        return 'disconnected'
      }
      return status
  }
}

/** A peer is (or was just) there: show its slot. */
export function isPeerPresent(status: SessionStatus): boolean {
  return status === 'connected' || status === 'reconnecting' || status === 'disconnected'
}
