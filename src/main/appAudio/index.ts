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

let current: AppAudioCapture | null = null

function supported(): boolean {
  if (process.platform === 'darwin') return macSupportsProcessTaps(release()) && macHelperExists()
  if (process.platform === 'win32')
    return windowsSupportsProcessLoopback(release()) && windowsLoopbackAvailable()
  return false
}

function stopCurrent(): void {
  current?.stop()
  current = null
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
    stopCurrent()
    const source = getSelectedSource()
    const plan = source && planAppAudio(source.id)
    if (!plan) throw new Error('No source to capture audio for')
    const sender = event.sender
    const onData = (samples: Float32Array): void => {
      if (!sender.isDestroyed()) sender.send(IPC.appAudioData, samples)
    }
    const start = process.platform === 'darwin' ? startMacCapture : startWindowsCapture
    const capture = await start(plan, onData)
    current = capture
    sender.once('destroyed', () => {
      if (current === capture) stopCurrent()
    })
    return { sampleRate: capture.sampleRate, detail: capture.detail }
  })

  ipcMain.handle(IPC.appAudioStop, (event) => {
    assertTrusted(event)
    stopCurrent()
  })
}
