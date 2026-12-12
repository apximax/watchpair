const POLL_MS = 250

/**
 * Reports the peak level (max |sample|, 0..1) of an audio track every 250 ms. The analyser is
 * not connected to the speakers, so nothing is played back. Returns a function that stops it.
 */
export function monitorAudioLevel(
  track: MediaStreamTrack,
  onPeak: (peak: number) => void,
): () => void {
  const context = new AudioContext()
  const source = context.createMediaStreamSource(new MediaStream([track]))
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  source.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)

  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    let peak = 0
    for (const value of samples) peak = Math.max(peak, Math.abs(value))
    onPeak(peak)
  }, POLL_MS)

  return () => {
    window.clearInterval(timer)
    source.disconnect()
    void context.close()
  }
}
