import { BrowserWindow, desktopCapturer, ipcMain, session, type IpcMainInvokeEvent } from 'electron'
import type { CaptureSource } from '../shared/api'
import { IPC } from '../shared/ipc'
import { decideDisplayMedia, toCaptureSources } from './captureSources'
import { isTrustedRendererUrl } from './trust'

const THUMBNAIL_SIZE = { width: 320, height: 180 }

let lastListed: CaptureSource[] = []
let selectedSource: CaptureSource | null = null

/** The source chosen in the picker; the capture step (#7) uses it for getDisplayMedia. */
export function getSelectedSource(): CaptureSource | null {
  return selectedSource
}

/** Registers the capture IPC handlers. Only our own renderer page may call them. */
export function registerCaptureIpc(rendererUrl: string): void {
  const assertTrusted = (event: IpcMainInvokeEvent): void => {
    if (!isTrustedRendererUrl(event.senderFrame?.url, rendererUrl)) {
      throw new Error('Untrusted IPC sender')
    }
  }

  ipcMain.handle(IPC.listSources, async (event) => {
    assertTrusted(event)
    const raw = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: THUMBNAIL_SIZE,
      fetchWindowIcons: true,
    })
    const ownWindowIds = new Set(BrowserWindow.getAllWindows().map((w) => w.getMediaSourceId()))
    lastListed = toCaptureSources(raw, ownWindowIds)
    return lastListed
  })

  ipcMain.handle(IPC.selectSource, (event, id: unknown) => {
    assertTrusted(event)
    const source = lastListed.find((s) => s.id === id)
    if (!source) throw new Error('Unknown capture source; refresh the list and try again')
    selectedSource = source
    return source
  })
}

/**
 * Answers getDisplayMedia from our page with the source selected in the picker plus system
 * audio (loopback); denies everything else.
 */
export function registerDisplayMediaHandler(rendererUrl: string): void {
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const grant = decideDisplayMedia({
      trusted: isTrustedRendererUrl(request.frame?.url, rendererUrl),
      videoRequested: request.videoRequested,
      audioRequested: request.audioRequested,
      selected: selectedSource,
    })
    callback(grant)
  })
}
