import { join } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import { parseInstanceId } from '../shared/instance'

// `--instance=<id>` runs a separate copy with its own user data (two peers on one machine).
const instanceId = parseInstanceId(process.argv)
if (instanceId) {
  app.setPath('userData', join(app.getPath('appData'), `watchpair-${instanceId}`))
}
const windowTitle = instanceId ? `watchpair [${instanceId}]` : 'watchpair'

function createWindow(): void {
  const window = new BrowserWindow({
    title: windowTitle,
    width: 1100,
    height: 720,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: instanceId ? [`--instance=${instanceId}`] : [],
    },
  })

  window.once('ready-to-show', () => window.show())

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

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

void app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
