import { release } from 'node:os'
import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { AppAudioStarted } from '../../shared/api'
import { IPC } from '../../shared/ipc'
import { getSelectedSource } from '../capture'
import { isTrustedRendererUrl } from '../trust'
import { macHelperExists, startMacCapture } from './macos'
import { macSupportsProcessTaps, planAppAudio, windowsSupportsProcessLoopback } from './plan'
import type { AppAudioCapture } from './types'
import { startWindowsCapture, windowsLoopbackAvailable } from './windows'

/**
 * Running captures by id. More than one can run: the "Choose & check" preview of a new source
 * next to the live share, and the old and new capture while the share changes source.
 */
const captures = new Map<number, AppAudioCapture>()
let nextId = 1

function supported(): boolean {
  if (process.platform === 'darwin') return macSupportsProcessTaps(release()) && macHelperExists()
  if (process.platform === 'win32')
    return windowsSupportsProcessLoopback(release()) && windowsLoopbackAvailable()
  return false
}

function stopCapture(id: number): void {
  const capture = captures.get(id)
  captures.delete(id)
  capture?.stop()
}

/** Per-app audio (spike for #27): PCM from a native capture to the renderer over IPC. */
export function registerAppAudioIpc(rendererUrl: string): void {
  const assertTrusted = (event: IpcMainInvokeEvent): void => {
    if (!isTrustedRendererUrl(event.senderFrame?.url, rendererUrl)) {
      throw new Error('Untrusted IPC sender')
    }
  }

  ipcMain.handle(IPC.appAudioSupported, (event) => {
    assertTrusted(event)
    return supported()
  })

  ipcMain.handle(IPC.appAudioStart, async (event): Promise<AppAudioStarted> => {
    assertTrusted(event)
    const source = getSelectedSource()
    const plan = source && planAppAudio(source.id)
    if (!plan) throw new Error('No source to capture audio for')
    const id = nextId++
    const sender = event.sender
    const onData = (samples: Float32Array): void => {
      if (!sender.isDestroyed()) sender.send(IPC.appAudioData, id, samples)
    }
    const start = process.platform === 'darwin' ? startMacCapture : startWindowsCapture
    const capture = await start(plan, onData)
    if (sender.isDestroyed()) {
      capture.stop()
      throw new Error('Renderer is gone')
    }
    captures.set(id, capture)
    sender.once('destroyed', () => stopCapture(id))
    return { id, sampleRate: capture.sampleRate, detail: capture.detail }
  })

  ipcMain.handle(IPC.appAudioStop, (event, id: unknown) => {
    assertTrusted(event)
    if (typeof id === 'number') stopCapture(id)
  })
}
