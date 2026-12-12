import { app, ipcMain, shell, systemPreferences, type IpcMainInvokeEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type { ScreenPermissionState } from '../shared/permissions'
import { isTrustedRendererUrl } from './trust'

/** System Settings → Privacy & Security → Screen & System Audio Recording (macOS 13+). */
const SCREEN_RECORDING_SETTINGS_URL =
  'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_ScreenCapture'

/** Registers the permissions IPC handlers. Only our own renderer page may call them. */
export function registerPermissionsIpc(rendererUrl: string): void {
  const assertTrusted = (event: IpcMainInvokeEvent): void => {
    if (!isTrustedRendererUrl(event.senderFrame?.url, rendererUrl)) {
      throw new Error('Untrusted IPC sender')
    }
  }

  ipcMain.handle(IPC.getScreenPermission, (event): ScreenPermissionState => {
    assertTrusted(event)
    const status =
      process.platform === 'darwin'
        ? systemPreferences.getMediaAccessStatus('screen')
        : 'not-applicable'
    return { status, packaged: app.isPackaged }
  })

  ipcMain.handle(IPC.openScreenSettings, async (event) => {
    assertTrusted(event)
    if (process.platform === 'darwin') await shell.openExternal(SCREEN_RECORDING_SETTINGS_URL)
  })

  ipcMain.handle(IPC.relaunch, (event) => {
    assertTrusted(event)
    // macOS applies a newly granted screen-recording permission only to a new process.
    app.relaunch()
    app.exit(0)
  })
}
