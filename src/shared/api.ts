import type { ScreenPermissionState } from './permissions'

/** The API the preload script exposes to the renderer as `window.watchpair`. */
export interface WatchpairApi {
  platform: string
  versions: RuntimeVersions
  /** Instance id from `--instance=<id>`, or null for the default instance. */
  instance: string | null
  capture: CaptureApi
  permissions: PermissionsApi
  window: WindowApi
  appAudio: AppAudioApi
}

export interface RuntimeVersions {
  electron: string
  chrome: string
  node: string
}

/** A screen or window that can be captured. */
export interface CaptureSource {
  /** desktopCapturer source id, e.g. "screen:1:0" or "window:1234:0". */
  id: string
  name: string
  kind: 'screen' | 'window'
  /** PNG data URL. */
  thumbnail: string
  /** PNG data URL of the owning app's icon (windows only), or null. */
  appIcon: string | null
}

export interface CaptureApi {
  /** Screens first, then windows by name. watchpair's own windows are excluded. */
  listSources(): Promise<CaptureSource[]>
  /** Selects a source from the last `listSources()` result for capture; rejects for unknown ids. */
  selectSource(id: string): Promise<CaptureSource>
}

export interface PermissionsApi {
  /** macOS Screen Recording status (`not-applicable` elsewhere) and whether this is a packaged build. */
  getScreen(): Promise<ScreenPermissionState>
  /** Opens System Settings → Privacy & Security → Screen & System Audio Recording (macOS). */
  openScreenSettings(): Promise<void>
  /** Restarts watchpair (macOS applies a newly granted permission only after a restart). */
  relaunch(): Promise<void>
}

/** Texts of the "leave the session?" dialog shown when the window is closed during a session. */
export interface CloseGuard {
  message: string
  detail: string
  leave: string
  cancel: string
}

export interface WindowApi {
  /** While sharing, hides this window from screen capture (content protection). */
  setSharing(sharing: boolean): Promise<void>
  /** Shows and focuses the window (the peer started sharing); never goes fullscreen. */
  bringToFront(): Promise<void>
  /** Ask before closing (localized texts), or null to close without asking. */
  setCloseGuard(guard: CloseGuard | null): Promise<void>
}

/** Started per-app audio capture (spike for #27). */
export interface AppAudioStarted {
  /** Identifies this capture: several can run at once (a preview next to a live share). */
  id: number
  sampleRate: number
  /** What is captured or excluded, for diagnostics. */
  detail: string
}

/** Per-app audio (spike for #27): audio of the shared window's app, or all but voice chats. */
export interface AppAudioApi {
  isSupported(): Promise<boolean>
  /** Starts capturing for the selected source; PCM (interleaved stereo Float32) goes to onData. */
  start(): Promise<AppAudioStarted>
  /** Stops one capture; the others keep running. */
  stop(id: number): Promise<void>
  /** Subscribes to the PCM chunks of one capture; returns an unsubscribe function. */
  onData(id: number, listener: (samples: Float32Array) => void): () => void
}
