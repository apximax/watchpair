import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { CloseGuard } from '../shared/api'
import { IPC } from '../shared/ipc'
import { isTrustedRendererUrl } from './trust'

/** Validates the close-guard payload from the renderer (localized texts, or null to clear it). */
export function parseCloseGuard(value: unknown): CloseGuard | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const text = (key: string): string | null =>
    typeof v[key] === 'string' && (v[key] as string).length > 0 && (v[key] as string).length < 500
      ? (v[key] as string)
      : null
  const message = text('message')
  const detail = text('detail')
  const leave = text('leave')
  const cancel = text('cancel')
  return message && detail && leave && cancel ? { message, detail, leave, cancel } : null
}

const guards = new WeakMap<BrowserWindow, CloseGuard>()

/** Asks before closing a window with a session ("Leave the session and quit?"). */
export function installCloseGuard(window: BrowserWindow): void {
  window.on('close', (event) => {
    const guard = guards.get(window)
    if (!guard) return
    event.preventDefault()
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      message: guard.message,
      detail: guard.detail,
      buttons: [guard.leave, guard.cancel],
      defaultId: 1,
      cancelId: 1,
    })
    if (choice !== 0) return
    guards.delete(window)
    app.quit()
  })
}

/** Registers the window IPC handlers. Only our own renderer page may call them. */
export function registerWindowIpc(rendererUrl: string): void {
  const windowOf = (event: IpcMainInvokeEvent): BrowserWindow => {
    if (!isTrustedRendererUrl(event.senderFrame?.url, rendererUrl)) {
      throw new Error('Untrusted IPC sender')
    }
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) throw new Error('No window for this sender')
    return window
  }

  // While sharing, keep our own window out of any screen capture (the peer must not see it).
  ipcMain.handle(IPC.setSharing, (event, sharing: unknown) => {
    windowOf(event).setContentProtection(sharing === true)
  })

  // The peer started sharing: show the viewer, but never force fullscreen.
  ipcMain.handle(IPC.bringToFront, (event) => {
    const window = windowOf(event)
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })

  ipcMain.handle(IPC.setCloseGuard, (event, value: unknown) => {
    const window = windowOf(event)
    const guard = parseCloseGuard(value)
    if (guard) guards.set(window, guard)
    else guards.delete(window)
  })
}
