import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, shell } from 'electron'
import { parseInstanceId } from '../shared/instance'
import { registerAppAudioIpc } from './appAudio'
import { registerCaptureIpc, registerDisplayMediaHandler } from './capture'
import { registerPermissionsIpc } from './permissions'
import { installCloseGuard, registerWindowIpc } from './window'

// `--instance=<id>` runs a separate copy with its own user data (two peers on one machine).
const instanceId = parseInstanceId(process.argv)
if (instanceId) {
  app.setPath('userData', join(app.getPath('appData'), `watchpair-${instanceId}`))
}
const windowTitle = instanceId ? `watchpair [${instanceId}]` : 'watchpair'

// The page our windows load: the vite dev server in dev, the bundled file otherwise.
const devServerUrl = !app.isPackaged ? process.env['ELECTRON_RENDERER_URL'] : undefined
const rendererFile = join(__dirname, '../renderer/index.html')
const rendererUrl = devServerUrl ?? pathToFileURL(rendererFile).href

function createWindow(): void {
  const window = new BrowserWindow({
    title: windowTitle,
    width: 1100,
    height: 720,
    show: false,
    // Dark like both themes' backdrops, so there is no white flash before the renderer paints.
    backgroundColor: '#0a0b18',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: instanceId ? [`--instance=${instanceId}`] : [],
      // Keep encoding and stats at full speed while the window is behind the movie.
      backgroundThrottling: false,
      // The viewer's video plays with sound without a click.
      autoplayPolicy: 'no-user-gesture-required',
    },
  })

  window.once('ready-to-show', () => window.show())
  installCloseGuard(window)

  // Keep our title (with the instance id) instead of the page's <title>.
  window.on('page-title-updated', (event) => {
    event.preventDefault()
    window.setTitle(windowTitle)
  })

  // Never open new Electron windows from content; send http(s) links to the system browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (devServerUrl) {
    void window.loadURL(devServerUrl)
  } else {
    void window.loadFile(rendererFile)
  }
}

void app.whenReady().then(() => {
  registerCaptureIpc(rendererUrl)
  registerDisplayMediaHandler(rendererUrl)
  registerPermissionsIpc(rendererUrl)
  registerWindowIpc(rendererUrl)
  registerAppAudioIpc(rendererUrl)
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
