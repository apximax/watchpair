import type { SessionSnapshot } from '../session'

/** Where the user navigated; the session can override it (a share running or arriving). */
export type Screen =
  { name: 'start' } | { name: 'lobby' } | { name: 'choose'; autoPickLast: boolean; change: boolean }

export type View = 'start' | 'lobby' | 'choose' | 'sharing' | 'viewer'

/**
 * The screen to show: our running share (S7) wins, unless we are picking its new source;
 * then the peer's share (S8) unless we stopped watching; otherwise where the user went.
 */
export function resolveView(screen: Screen, session: SessionSnapshot | null): View {
  if (!session) return 'start'
  if (session.localSharing) return screen.name === 'choose' && screen.change ? 'choose' : 'sharing'
  if (session.peerSharing && !session.peerSharing.paused) return 'viewer'
  return screen.name === 'choose' ? 'choose' : 'lobby'
}
