/** Backend-neutral signaling: nostr now, mqtt (#22) and manual copy-paste (#21) later. */

export type SignalingName = 'nostr' | 'mqtt' | 'manual'

export type Unsubscribe = () => void

/** JSON data for control messages between the peers. */
export type SignalingData =
  null | string | number | boolean | SignalingData[] | { [key: string]: SignalingData }

export interface SignalingError {
  /**
   * - `room-full`: we were turned away, two people are already in the session;
   * - `relay-failed`: the signaling relays could not be reached;
   * - `connect-failed`: a peer was found but the direct connection failed;
   * - `other`: anything else (message has details).
   */
  kind: 'room-full' | 'relay-failed' | 'connect-failed' | 'other'
  message: string
}

/** A joined session room. Peers are identified by an opaque peer id. */
export interface SignalingRoom {
  /** Resolves once the room is announced on the signaling backend. */
  ready(): Promise<void>
  onPeerJoin(listener: (peerId: string) => void): Unsubscribe
  onPeerLeave(listener: (peerId: string) => void): Unsubscribe
  onError(listener: (error: SignalingError) => void): Unsubscribe
  /** Sends a control message on a channel (short names, e.g. "share"); all peers if no id. */
  send(channel: string, data: SignalingData, peerId?: string): Promise<void>
  onMessage(channel: string, listener: (data: SignalingData, peerId: string) => void): Unsubscribe
  addStream(stream: MediaStream, peerId?: string): Promise<void>
  removeStream(stream: MediaStream, peerId?: string): void
  onPeerStream(listener: (stream: MediaStream, peerId: string) => void): Unsubscribe
  /** The underlying connection to a peer (encoder settings and stats, M3), if direct. */
  connection(peerId: string): RTCPeerConnection | null
  leave(): Promise<void>
}

export interface Signaling {
  readonly name: SignalingName
  /** Joins the room for a session code; the code is also the room password. */
  join(code: string): SignalingRoom
}
