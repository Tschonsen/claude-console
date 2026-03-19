import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'

let mainWindow: BrowserWindow | null = null
let ptyProcess: any = null // node-pty types loaded dynamically

const isDev = process.env.NODE_ENV !== 'production'

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1200,
    minHeight: 700,
    title: 'Claude Console',
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
    killPty()
  })
}

function spawnPty(cwd: string) {
  killPty()

  // Dynamic require because node-pty is a native module
  const pty = require('node-pty')

  const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash'

  ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 120,
    rows: 30,
    cwd: cwd,
    env: process.env,
  })

  ptyProcess.onData((data: string) => {
    mainWindow?.webContents.send('terminal:data', data)
  })

  ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
    mainWindow?.webContents.send('terminal:exit', exitCode)
    ptyProcess = null
  })

  // Send initial command to start claude
  setTimeout(() => {
    ptyProcess?.write('claude\r')
  }, 500)
}

function killPty() {
  if (ptyProcess) {
    ptyProcess.kill()
    ptyProcess = null
  }
}

// IPC handlers
ipcMain.handle('terminal:start', (_event, cwd: string) => {
  spawnPty(cwd)
  return true
})

ipcMain.handle('terminal:write', (_event, data: string) => {
  if (ptyProcess) {
    ptyProcess.write(data)
    return true
  }
  return false
})

ipcMain.handle('terminal:resize', (_event, cols: number, rows: number) => {
  if (ptyProcess) {
    ptyProcess.resize(cols, rows)
  }
})

ipcMain.handle('terminal:stop', () => {
  killPty()
  return true
})

ipcMain.handle('terminal:isRunning', () => {
  return ptyProcess !== null
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  killPty()
  app.quit()
})
