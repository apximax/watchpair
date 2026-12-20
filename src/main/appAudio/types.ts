/** A running per-app audio capture: interleaved stereo Float32 PCM goes to `onData`. */
export interface AppAudioCapture {
  sampleRate: number
  /** Diagnostics for the spike: what was captured or excluded. */
  detail: string
  stop(): void
}

export type OnSamples = (samples: Float32Array) => void
