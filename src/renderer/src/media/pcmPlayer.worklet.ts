// AudioWorklet that plays interleaved stereo Float32 PCM posted to its port (spike for #27).
// A small jitter buffer: waits for TARGET frames before playing, plays silence on underrun and
// drops the oldest audio when the backlog grows past MAX, so latency stays bounded.

declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void

const TARGET_SECONDS = 0.04
const MAX_SECONDS = 0.15

class PcmPlayer extends AudioWorkletProcessor {
  private readonly ring = new Float32Array(sampleRate * 2 * 2) // 2 s of stereo
  private read = 0
  private write = 0
  private size = 0 // frames buffered
  private primed = false
  private readonly target = Math.round(sampleRate * TARGET_SECONDS)
  private readonly max = Math.round(sampleRate * MAX_SECONDS)
  private underruns = 0
  private drops = 0
  private lastReport = 0

  constructor() {
    super()
    this.port.onmessage = (event: MessageEvent<Float32Array>) => this.push(event.data)
  }

  private push(samples: Float32Array): void {
    const capacity = this.ring.length / 2
    const frames = samples.length / 2
    for (let i = 0; i < frames; i++) {
      this.ring[this.write * 2] = samples[i * 2]!
      this.ring[this.write * 2 + 1] = samples[i * 2 + 1]!
      this.write = (this.write + 1) % capacity
    }
    this.size = Math.min(this.size + frames, capacity)
    if (this.size > this.max) {
      const drop = this.size - this.target
      this.read = (this.read + drop) % capacity
      this.size -= drop
      this.drops++
    }
    if (!this.primed && this.size >= this.target) this.primed = true
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const [left, right] = outputs[0] ?? []
    if (!left || !right) return true
    const capacity = this.ring.length / 2
    for (let i = 0; i < left.length; i++) {
      if (this.primed && this.size > 0) {
        left[i] = this.ring[this.read * 2]!
        right[i] = this.ring[this.read * 2 + 1]!
        this.read = (this.read + 1) % capacity
        this.size--
      } else {
        if (this.primed) {
          this.primed = false
          this.underruns++
        }
        left[i] = 0
        right[i] = 0
      }
    }
    this.lastReport += left.length
    if (this.lastReport >= sampleRate) {
      this.lastReport = 0
      this.port.postMessage({
        buffered: this.size / sampleRate,
        underruns: this.underruns,
        drops: this.drops,
      })
    }
    return true
  }
}

registerProcessor('pcm-player', PcmPlayer)
