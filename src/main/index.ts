import { app, BrowserWindow, shell, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { AdapterRegistry } from './providers/registry'
import { OrchestrationEngine } from './orchestrator/engine'
import { DatabaseService } from './database/db'
import { registerIpcHandlers } from './ipc/handlers'
import { decryptWithOSKeychain } from './security/vault'

let mainWindow: BrowserWindow | null = null
let db: DatabaseService
let registry: AdapterRegistry
let engine: OrchestrationEngine

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow!.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

async function initializeServices(): Promise<void> {
  db = new DatabaseService()
  await db.init()
  registry = new AdapterRegistry()
  engine = new OrchestrationEngine(registry, db)

  const savedConfigs = db.getProviderConfigs()
  for (const config of savedConfigs) {
    if (config.isEnabled && config.apiKeyEnc) {
      try {
        const apiKey = decryptWithOSKeychain(config.apiKeyEnc)
        await registry.activate(config.providerId, {
          apiKey,
          baseUrl: config.baseUrl,
          timeoutMs: config.timeoutMs,
        })
      } catch (err) {
        console.error(`Failed to restore provider ${config.providerId}:`, err)
      }
    }
  }
}

// Immediate startup log for debugging
import { writeFileSync } from 'fs'
import { homedir } from 'os'
try { writeFileSync(homedir() + '/uap-start.log', 'main process started at ' + new Date().toISOString() + '\n', 'utf8') } catch {}

process.on('unhandledRejection', (reason) => {
  const { writeFileSync } = require('fs')
  const { join } = require('path')
  writeFileSync(join(require('os').homedir(), 'uap-crash.log'), String(reason) + '\n' + (reason as any)?.stack, 'utf8')
})

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.uap.unified-ai-platform')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  await initializeServices()
  createWindow()

  if (mainWindow) {
    registerIpcHandlers(mainWindow, registry, engine, db)
  }

  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize()
    else mainWindow?.maximize()
  })
  ipcMain.on('window:close', () => mainWindow?.close())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  registry.disposeAll()
  db.close()
  if (process.platform !== 'darwin') app.quit()
})
