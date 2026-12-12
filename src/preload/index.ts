import { contextBridge, ipcRenderer } from 'electron'
import type { CaptureSource, WatchpairApi } from '../shared/api'
import { parseInstanceId } from '../shared/instance'
import { IPC } from '../shared/ipc'

// Runs sandboxed: only `electron` (contextBridge, ipcRenderer) and a limited `process` are available.
// Expose narrow functions only, never ipcRenderer itself.
const api: WatchpairApi = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron ?? '',
    chrome: process.versions.chrome ?? '',
    node: process.versions.node,
  },
  // Main forwards the flag through `additionalArguments`.
  instance: parseInstanceId(process.argv),
  capture: {
    listSources: (): Promise<CaptureSource[]> => ipcRenderer.invoke(IPC.listSources),
    selectSource: (id: string): Promise<CaptureSource> => ipcRenderer.invoke(IPC.selectSource, id),
  },
}

contextBridge.exposeInMainWorld('watchpair', api)
