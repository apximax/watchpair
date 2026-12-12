import { contextBridge } from 'electron'
import type { WatchpairApi } from '../shared/api'
import { parseInstanceId } from '../shared/instance'

// Runs sandboxed: only `electron` (contextBridge, ipcRenderer) and a limited `process` are available.
const api: WatchpairApi = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron ?? '',
    chrome: process.versions.chrome ?? '',
    node: process.versions.node,
  },
  // Main forwards the flag through `additionalArguments`.
  instance: parseInstanceId(process.argv),
}

contextBridge.exposeInMainWorld('watchpair', api)
