import type { WatchpairApi } from '../shared/api'

declare global {
  interface Window {
    watchpair: WatchpairApi
  }
}
