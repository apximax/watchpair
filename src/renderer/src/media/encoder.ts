/**
 * Encoder settings for the shared video (ARCHITECTURE.md, "Quality first"): up to ~25 Mbps,
 * 60 fps, full resolution, and under load keep the frame rate and lose resolution instead.
 */
export const ENCODER_SETTINGS = {
  maxBitrate: 25_000_000,
  maxFramerate: 60,
  scaleResolutionDownBy: 1,
  degradationPreference: 'maintain-framerate',
} as const satisfies RTCRtpEncodingParameters & { degradationPreference: RTCDegradationPreference }

/** Content hint for the shared video track: a movie, not a document. */
export const VIDEO_CONTENT_HINT = 'motion'

/** How often a not-yet-negotiated sender is retried (on each return to `stable`). */
const MAX_ATTEMPTS = 5

/** Send parameters with ENCODER_SETTINGS on every encoding (one encoding if there are none). */
export function withEncoderSettings(params: RTCRtpSendParameters): RTCRtpSendParameters {
  const { degradationPreference, ...encoding } = ENCODER_SETTINGS
  const encodings = params.encodings.length > 0 ? params.encodings : [{}]
  return {
    ...params,
    degradationPreference,
    encodings: encodings.map((e) => ({ ...e, ...encoding })),
  }
}

/** The parts of RTCRtpSender we use. */
export interface SenderLike {
  readonly track: { kind: string } | null
  getParameters(): RTCRtpSendParameters
  setParameters(params: RTCRtpSendParameters): Promise<void>
}

/** The parts of RTCPeerConnection we use. */
export interface ConnectionLike {
  readonly signalingState: RTCSignalingState
  getSenders(): readonly SenderLike[]
  addEventListener(type: 'signalingstatechange', listener: () => void): void
  removeEventListener(type: 'signalingstatechange', listener: () => void): void
}

/** The parts of MediaStream we use. */
export interface StreamLike {
  getVideoTracks(): readonly { contentHint: string }[]
}

/** Applies the settings to one sender; false if it is not negotiated yet (retry later). */
async function applyToSender(sender: SenderLike): Promise<boolean> {
  const params = sender.getParameters()
  if (params.encodings.length === 0) return false
  try {
    await sender.setParameters(withEncoderSettings(params))
    return true
  } catch (error) {
    if (error instanceof DOMException && error.name === 'InvalidStateError') return false
    // Some Chromium versions reject degradationPreference: apply the rest.
    console.warn('[encoder] setParameters failed, retrying without degradationPreference', error)
    const fallback = withEncoderSettings(sender.getParameters())
    delete fallback.degradationPreference
    await sender
      .setParameters(fallback)
      .catch((e: unknown) => console.warn('[encoder] setParameters failed', e))
    return true
  }
}

/**
 * Sets the content hint on the stream's video tracks and the encoder settings on the
 * connection's senders of those tracks. Senders that are not negotiated yet are retried when
 * the connection returns to `stable`. Returns a function that stops the retries.
 */
export function applyEncoderSettings(connection: ConnectionLike, stream: StreamLike): () => void {
  const tracks = new Set<object>(stream.getVideoTracks())
  for (const track of tracks) (track as { contentHint: string }).contentHint = VIDEO_CONTENT_HINT

  const done = new Set<SenderLike>()
  let attempts = 0
  let stopped = false

  const stop = (): void => {
    stopped = true
    connection.removeEventListener('signalingstatechange', onState)
  }

  const attempt = async (): Promise<void> => {
    if (stopped) return
    attempts++
    const senders = connection.getSenders().filter((s) => s.track && tracks.has(s.track))
    let pending = senders.length === 0
    for (const sender of senders) {
      if (done.has(sender)) continue
      if (await applyToSender(sender)) done.add(sender)
      else pending = true
    }
    if (!pending || attempts >= MAX_ATTEMPTS) stop()
  }

  function onState(): void {
    if (connection.signalingState === 'stable') void attempt()
  }

  connection.addEventListener('signalingstatechange', onState)
  void attempt()
  return stop
}
