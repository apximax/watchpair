/** Voice chat apps whose audio must not go to the peer (it is the peer's own voice). */
export const VOICE_APPS: readonly { name: string; macBundles: string[]; winExe: string[] }[] = [
  {
    name: 'Discord',
    macBundles: ['com.hnc.Discord'],
    winExe: ['discord.exe', 'discordptb.exe', 'discordcanary.exe'],
  },
  {
    name: 'Telegram',
    macBundles: ['ru.keepcoder.Telegram', 'com.tdesktop.Telegram'],
    winExe: ['telegram.exe'],
  },
  { name: 'Zoom', macBundles: ['us.zoom.xos'], winExe: ['zoom.exe'] },
  {
    name: 'Teams',
    macBundles: ['com.microsoft.teams2', 'com.microsoft.teams'],
    winExe: ['ms-teams.exe', 'teams.exe'],
  },
  { name: 'Slack', macBundles: ['com.tinyspeck.slackmacgap'], winExe: ['slack.exe'] },
  { name: 'WhatsApp', macBundles: ['net.whatsapp.WhatsApp'], winExe: ['whatsapp.exe'] },
  { name: 'Signal', macBundles: ['org.whispersystems.signal-desktop'], winExe: ['signal.exe'] },
  { name: 'Viber', macBundles: ['com.viber.osx'], winExe: ['viber.exe'] },
  { name: 'Skype', macBundles: ['com.skype.skype'], winExe: ['skype.exe'] },
  // FaceTime and other Apple calls play through avconferenced.
  { name: 'FaceTime', macBundles: ['com.apple.FaceTime', 'com.apple.avconferenced'], winExe: [] },
]

/** What to capture: the app behind a shared window, or everything except voice chats. */
export type AppAudioPlan = { mode: 'window'; windowId: number } | { mode: 'exclude-voice' }

/**
 * Sharing a window → only its app's audio; sharing a screen → all audio except voice chats.
 * Source ids look like "window:<id>:0" / "screen:<id>:0"; returns null for anything else.
 */
export function planAppAudio(sourceId: string): AppAudioPlan | null {
  const match = /^(window|screen):(\d+):\d+$/.exec(sourceId)
  if (!match) return null
  if (match[1] === 'screen') return { mode: 'exclude-voice' }
  const windowId = Number(match[2])
  return Number.isSafeInteger(windowId) && windowId > 0 ? { mode: 'window', windowId } : null
}

export interface WinProcess {
  ProcessId: number
  ParentProcessId: number
  Name: string
}

/**
 * Windows process loopback can exclude only one process tree. Picks the root process of the
 * first running voice app (in VOICE_APPS order): a matching process whose parent is not the
 * same app.
 */
export function pickExcludedRoot(processes: readonly WinProcess[]): WinProcess | null {
  for (const app of VOICE_APPS) {
    const names = new Set(app.winExe)
    const ofApp = processes.filter((p) => names.has(p.Name.toLowerCase()))
    if (ofApp.length === 0) continue
    const pids = new Set(ofApp.map((p) => p.ProcessId))
    return ofApp.find((p) => !pids.has(p.ParentProcessId)) ?? ofApp[0]!
  }
  return null
}

/** True if this Windows release supports process loopback (build 20348+, i.e. Windows 11). */
export function windowsSupportsProcessLoopback(release: string): boolean {
  const build = Number(release.split('.')[2])
  return Number.isFinite(build) && build >= 20348
}

/** True if this macOS (Darwin) release has CoreAudio process taps (macOS 14.2 = Darwin 23.2). */
export function macSupportsProcessTaps(darwinRelease: string): boolean {
  const [major = 0, minor = 0] = darwinRelease.split('.').map(Number)
  return major > 23 || (major === 23 && minor >= 2)
}

/** Converts interleaved signed 16-bit PCM to Float32 in [-1, 1). */
export function int16ToFloat32(bytes: Uint8Array): Float32Array {
  const samples = Math.floor(bytes.byteLength / 2)
  const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2)
  const out = new Float32Array(samples)
  for (let i = 0; i < samples; i++) out[i] = view.getInt16(i * 2, true) / 32768
  return out
}
