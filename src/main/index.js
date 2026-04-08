import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false   // allows file:// PDF loads from the renderer
    },
    title: 'PDF AI Chat',
    backgroundColor: '#1e1e2e',
    show: false
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

// ── Persistent storage helpers ──────────────────────────────────────────────

function getStoragePath() {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return join(dir, 'app-data.json')
}

function readStorage() {
  const p = getStoragePath()
  if (!existsSync(p)) return {}
  try { return JSON.parse(readFileSync(p, 'utf-8')) } catch { return {} }
}

function writeStorage(data) {
  writeFileSync(getStoragePath(), JSON.stringify(data, null, 2), 'utf-8')
}

// ── App lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ── IPC handlers ─────────────────────────────────────────────────────────────

ipcMain.handle('open-pdf-dialog', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Open PDF File',
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
    properties: ['openFile']
  })
  return canceled ? null : filePaths[0]
})

ipcMain.handle('read-file', async (_event, filePath) => {
  // Transfer as base64 string — avoids structured-clone issues with large Node Buffers
  return readFileSync(filePath).toString('base64')
})

ipcMain.handle('get-store', async (_event, key) => {
  const store = readStorage()
  return key ? (store[key] ?? null) : store
})

ipcMain.handle('set-store', async (_event, key, value) => {
  const store = readStorage()
  store[key] = value
  writeStorage(store)
})
