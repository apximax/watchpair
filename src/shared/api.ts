/** The API the preload script exposes to the renderer as `window.watchpair`. */
export interface WatchpairApi {
  platform: string
  versions: RuntimeVersions
}

export interface RuntimeVersions {
  electron: string
  chrome: string
  node: string
}
