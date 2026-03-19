import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { spawn, ChildProcessWithoutNullStreams } from 'child_process'

let mainWindow: BrowserWindow | null = null
let claudeProcess: ChildProcessWithoutNullStreams | null = null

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
    killClaude()
  })
}

// Spawn Claude Code CLI as a child process
function spawnClaude(cwd: string) {
  killClaude()

  claudeProcess = spawn('claude', [], {
    cwd,
    shell: true,
    env: { ...process.env, FORCE_COLOR: '0' }, // disable color codes for clean parsing
  })

  claudeProcess.stdout.on('data', (data: Buffer) => {
    const text = data.toString()
    mainWindow?.webContents.send('claude:stdout', text)
  })

  claudeProcess.stderr.on('data', (data: Buffer) => {
    const text = data.toString()
    mainWindow?.webContents.send('claude:stderr', text)
  })

  claudeProcess.on('exit', (code: number | null) => {
    mainWindow?.webContents.send('claude:exit', code)
    claudeProcess = null
  })
}

function killClaude() {
  if (claudeProcess) {
    claudeProcess.kill()
    claudeProcess = null
  }
}

// IPC handlers — React frontend talks to Electron main process
ipcMain.handle('claude:start', (_event, cwd: string) => {
  spawnClaude(cwd)
  return true
})

ipcMain.handle('claude:send', (_event, input: string) => {
  if (claudeProcess?.stdin.writable) {
    claudeProcess.stdin.write(input + '\n')
    return true
  }
  return false
})

ipcMain.handle('claude:stop', () => {
  killClaude()
  return true
})

ipcMain.handle('claude:isRunning', () => {
  return claudeProcess !== null && !claudeProcess.killed
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  killClaude()
  app.quit()
})
