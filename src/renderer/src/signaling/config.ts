/** Shared signaling settings. Relays here must also be in the CSP connect-src (index.html). */

export const APP_ID = 'apximax/watchpair'

/** Two people per session (the room refuses a third). */
export const MAX_USERS = 2

export const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
]

/**
 * Pinned Nostr relays (from Trystero's defaults, checked to answer), so the CSP can list them
 * exactly. If one dies, replace it here and in index.html; csp.test.ts keeps them in sync.
 */
export const NOSTR_RELAYS = [
  'wss://relay.primal.net',
  'wss://relay.nostr.net',
  'wss://relay.snort.social',
  'wss://bucket.coracle.social',
  'wss://nostr.data.haus',
]
