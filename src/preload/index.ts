import { contextBridge, ipcRenderer } from 'electron'
import type { CaptureSource, CloseGuard, WatchpairApi } from '../shared/api'
import type { ScreenPermissionState } from '../shared/permissions'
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
  permissions: {
    getScreen: (): Promise<ScreenPermissionState> => ipcRenderer.invoke(IPC.getScreenPermission),
    openScreenSettings: (): Promise<void> => ipcRenderer.invoke(IPC.openScreenSettings),
    relaunch: (): Promise<void> => ipcRenderer.invoke(IPC.relaunch),
  },
  window: {
    setSharing: (sharing: boolean): Promise<void> => ipcRenderer.invoke(IPC.setSharing, sharing),
    bringToFront: (): Promise<void> => ipcRenderer.invoke(IPC.bringToFront),
    setCloseGuard: (guard: CloseGuard | null): Promise<void> =>
      ipcRenderer.invoke(IPC.setCloseGuard, guard),
  },
}

contextBridge.exposeInMainWorld('watchpair', api)
