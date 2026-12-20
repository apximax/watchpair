import { preferredVideoCodec, preferVideoCodecs } from '../media/codecs'

let cached: typeof RTCPeerConnection | undefined

/**
 * An RTCPeerConnection class that puts our preferred video codec (hardware H.264) first on
 * every video track it sends. Trystero creates its connections with it (`rtcPolyfill`). The
 * preference is set synchronously in addTrack, before Trystero's negotiationneeded offer.
 * Undefined where WebRTC is missing (unit tests in Node).
 */
export function codecPreferringPeerConnection(): typeof RTCPeerConnection | undefined {
  if (typeof RTCPeerConnection === 'undefined') return undefined
  cached ??= class extends RTCPeerConnection {
    override addTrack(track: MediaStreamTrack, ...streams: MediaStream[]): RTCRtpSender {
      const sender = super.addTrack(track, ...streams)
      if (track.kind === 'video') {
        const transceiver = this.getTransceivers().find((t) => t.sender === sender)
        const codecs = RTCRtpReceiver.getCapabilities('video')?.codecs ?? []
        try {
          transceiver?.setCodecPreferences(
            preferVideoCodecs(codecs, preferredVideoCodec(localStorage)),
          )
        } catch (error) {
          console.warn('[codecs] setCodecPreferences failed; using the default order', error)
        }
      }
      return sender
    }
  }
  return cached
}
