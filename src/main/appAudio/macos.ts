import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { VOICE_APPS, type AppAudioPlan } from './plan'
import type { AppAudioCapture, OnSamples } from './types'

/** The helper built by scripts/build-mac-audio.sh (Contents/Resources in a packaged app). */
export function macHelperPath(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'watchpair-audio')
    : join(app.getAppPath(), 'resources', 'mac', 'watchpair-audio')
}

export function macHelperExists(): boolean {
  return existsSync(macHelperPath())
}

interface HelperLine {
  type: string
  sampleRate?: number
  message?: string
  pid?: number
  pids?: number[]
  bundleId?: string
}

/** Starts the CoreAudio tap helper; resolves once it reports its format. */
export function startMacCapture(plan: AppAudioPlan, onData: OnSamples): Promise<AppAudioCapture> {
  const args =
    plan.mode === 'window'
      ? ['capture', '--window', String(plan.windowId)]
      : [
          'capture',
          '--exclude',
          [
            ...VOICE_APPS.flatMap((a) => a.macBundles),
            // Spike testing only: extra bundle ids to exclude.
            ...(process.env['WATCHPAIR_AUDIO_EXCLUDE']?.split(',') ?? []),
          ].join(','),
        ]
  const child = spawn(macHelperPath(), args, { stdio: ['pipe', 'pipe', 'pipe'] })
  const details: string[] = []
  let leftover = Buffer.alloc(0)

  child.stdout.on('data', (chunk: Buffer) => {
    const data = leftover.length ? Buffer.concat([leftover, chunk]) : chunk
    const usable = data.length - (data.length % 8) // whole stereo Float32 frames
    leftover = Buffer.from(data.subarray(usable))
    if (usable === 0) return
    const copy = new Float32Array(usable / 4)
    new Uint8Array(copy.buffer).set(data.subarray(0, usable))
    onData(copy)
  })

  return new Promise((resolve, reject) => {
    let settled = false
    let buffered = ''
    const stop = (): void => {
      child.stdin.end()
      child.kill('SIGTERM')
    }
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      stop()
      reject(new Error('The audio helper did not start in time'))
    }, 5000)

    child.stderr.on('data', (chunk: Buffer) => {
      buffered += chunk.toString('utf8')
      const lines = buffered.split('\n')
      buffered = lines.pop() ?? ''
      for (const raw of lines) {
        let line: HelperLine
        try {
          line = JSON.parse(raw) as HelperLine
        } catch {
          continue
        }
        console.log('[appAudio]', raw)
        if (line.type === 'window') details.push(`window app ${line.bundleId} (pid ${line.pid})`)
        if (line.type === 'processes') details.push(`pids ${line.pids?.join(' ')}`)
        if (settled) continue
        if (line.type === 'format' && line.sampleRate) {
          settled = true
          clearTimeout(timer)
          resolve({
            sampleRate: line.sampleRate,
            get detail() {
              return `macOS ${plan.mode}: ${details.join('; ')}`
            },
            stop,
          })
        } else if (line.type === 'error') {
          settled = true
          clearTimeout(timer)
          reject(new Error(line.message ?? 'Audio helper error'))
        }
      }
    })
    child.on('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(error)
    })
    child.on('exit', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(new Error(`The audio helper exited (${code})`))
    })
  })
}
