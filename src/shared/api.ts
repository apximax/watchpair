import type { ScreenPermissionState } from './permissions'

/** The API the preload script exposes to the renderer as `window.watchpair`. */
export interface WatchpairApi {
  platform: string
  versions: RuntimeVersions
  /** Instance id from `--instance=<id>`, or null for the default instance. */
  instance: string | null
  capture: CaptureApi
  permissions: PermissionsApi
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
