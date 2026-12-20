import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import { int16ToFloat32, pickExcludedRoot, type AppAudioPlan, type WinProcess } from './plan'
import type { AppAudioCapture, OnSamples } from './types'
import { followExcludedRoot } from './follow'

const run = promisify(execFile)

interface LoopbackCapture {
  readonly lastError: string | null
  start(processId: number, callback: (chunk: Buffer) => void): void
  startSystemAudio(callback: (chunk: Buffer) => void, excludeProcessId?: number): void
  stop(): void
}

/** loopback-capture is an optional, Windows-only dependency; loaded at runtime. */
function loadLoopback(): { LoopbackCapture: new () => LoopbackCapture } | null {
  try {
    const require = createRequire(__filename)
    const mod = require('loopback-capture') as {
      default?: { LoopbackCapture: new () => LoopbackCapture }
      LoopbackCapture?: new () => LoopbackCapture
    }
    const ctor = mod.LoopbackCapture ?? mod.default?.LoopbackCapture
    return ctor ? { LoopbackCapture: ctor } : null
  } catch (error) {
    console.error('[appAudio] loopback-capture failed to load', error)
    return null
  }
}

export function windowsLoopbackAvailable(): boolean {
  return loadLoopback() !== null
}

async function powershell(script: string): Promise<string> {
  const { stdout } = await run(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, timeout: 10000 },
  )
  return stdout.trim()
}

/** The process that owns a window (HWND, as in the desktopCapturer id). */
async function windowPid(hwnd: number): Promise<number> {
  const script = [
    'Add-Type -Namespace WP -Name User32 -MemberDefinition \'[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hWnd, out uint pid);\'',
    '$p = [uint32]0',
    `[void][WP.User32]::GetWindowThreadProcessId([System.IntPtr]${hwnd}, [ref]$p)`,
    '$p',
  ].join('; ')
  const pid = Number(await powershell(script))
  if (!Number.isInteger(pid) || pid <= 0) throw new Error('Could not find the window process')
  return pid
}

async function listProcesses(): Promise<WinProcess[]> {
  const json = await powershell(
    'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name | ConvertTo-Json -Compress',
  )
  const parsed = JSON.parse(json) as WinProcess | WinProcess[]
  return Array.isArray(parsed) ? parsed : [parsed]
}

export async function startWindowsCapture(
  plan: AppAudioPlan,
  onData: OnSamples,
): Promise<AppAudioCapture> {
  const loopback = loadLoopback()
  if (!loopback) throw new Error('loopback-capture is not available')
  const onChunk = (chunk: Buffer): void => onData(int16ToFloat32(chunk))

  if (plan.mode === 'window') {
    const pid = await windowPid(plan.windowId)
    const capture = new loopback.LoopbackCapture()
    capture.start(pid, onChunk)
    const detail = `Windows window: process tree of pid ${pid}`
    console.log('[appAudio]', detail)
    return { sampleRate: 48000, detail, stop: () => stopLoopback(capture) }
  }

  // Screen: everything except one voice app. The exclusion is bound to a PID, so follow the
  // voice app and restart the capture when its root process changes.
  const startSystem = (root: WinProcess | null): LoopbackCapture => {
    const capture = new loopback.LoopbackCapture()
    if (root) capture.startSystemAudio(onChunk, root.ProcessId)
    else capture.startSystemAudio(onChunk)
    return capture
  }
  const initial = pickExcludedRoot(await listProcesses())
  let capture = startSystem(initial)
  const detail = describeScreen(initial)
  console.log('[appAudio]', detail)
  const follower = followExcludedRoot(initial, listProcesses, (root) => {
    // Stop first: two captures at once would feed duplicate audio for a moment.
    stopLoopback(capture)
    capture = startSystem(root)
    console.log('[appAudio] voice app changed:', describeScreen(root))
  })
  return {
    sampleRate: 48000,
    detail,
    stop: () => {
      follower.stop()
      stopLoopback(capture)
    },
  }
}

function describeScreen(root: WinProcess | null): string {
  return root
    ? `Windows screen: all except ${root.Name} tree (pid ${root.ProcessId})`
    : 'Windows screen: no voice app running, whole system'
}

function stopLoopback(capture: LoopbackCapture): void {
  if (capture.lastError) console.error('[appAudio]', capture.lastError)
  try {
    capture.stop()
  } catch (error) {
    console.error('[appAudio] stop', error)
  }
}
