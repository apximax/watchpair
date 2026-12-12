/** The API the preload script exposes to the renderer as `window.watchpair`. */
export interface WatchpairApi {
  platform: string
  versions: RuntimeVersions
  /** Instance id from `--instance=<id>`, or null for the default instance. */
  instance: string | null
}

export interface RuntimeVersions {
  electron: string
  chrome: string
  node: string
}
