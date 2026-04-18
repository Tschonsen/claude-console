import { app, BrowserWindow, ipcMain } from 'electron'
import path from 'path'
import { execSync } from 'child_process'
import fs from 'fs'

let mainWindow: BrowserWindow | null = null

// Multi-session support
interface Session {
  id: string
  pty: any
  cwd: string
  label: string
}
const sessions = new Map<string, Session>()
let activeSessionId: string = ''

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
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
    killAllSessions()
  })
}

function generateSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}

function spawnSession(cwd: string, label?: string): string {
  const pty = require('node-pty')
  const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash'
  const sessionId = generateSessionId()

  const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 120,
    rows: 30,
    cwd: cwd,
    env: process.env,
  })

  const session: Session = { id: sessionId, pty: ptyProcess, cwd, label: label || path.basename(cwd) }
  sessions.set(sessionId, session)
  activeSessionId = sessionId

  ptyProcess.onData((data: string) => {
    mainWindow?.webContents.send('terminal:data', sessionId, data)
  })

  ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
    mainWindow?.webContents.send('terminal:exit', sessionId, exitCode)
    sessions.delete(sessionId)
  })

  // Write system prompt to temp file to avoid shell quoting issues
  const systemPrompt = [
    'Du laeufst innerhalb von Claude Console, einem Electron-Desktop-Wrapper.',
    'Der User interagiert ueber eine UI mit folgenden Features:',
    '- Mode-Selector: Chat/Plan/Code/Refactor/Audit/Fix/Explain/Test',
    '- Notes-Panel: Der User kann Notizen anlegen und an dich senden.',
    '- File-Tree: Zeigt Dateien im Arbeitsverzeichnis mit Git-Status.',
    '- Context-Meter: Zeigt Token-Verbrauch.',
    '- Action-Buttons: Approve/Deny/Cancel Buttons die y/n/Ctrl+C senden.',
    '- Agent-Monitor: Zeigt laufende Sub-Agents.',
    '- Approval-Queue: Zeigt pending Tool-Approvals.',
    '- Diff-Viewer: Zeigt Datei-Aenderungen visuell.',
    '- Multi-Session: Mehrere Sessions gleichzeitig.',
    'Nutze diese Kontextinfos um bessere Antworten zu geben.',
  ].join(' ')

  const tmpFile = path.join(app.getPath('temp'), `claude-console-prompt-${sessionId}.txt`)
  fs.writeFileSync(tmpFile, systemPrompt, 'utf-8')

  setTimeout(() => {
    const cmd = process.platform === 'win32'
      ? `$p = Get-Content '${tmpFile}' -Raw; claude --append-system-prompt $p`
      : `claude --append-system-prompt "$(cat '${tmpFile}')"`
    ptyProcess?.write(cmd + '\r')
  }, 500)

  return sessionId
}

function killSession(sessionId: string) {
  const session = sessions.get(sessionId)
  if (session) {
    session.pty.kill()
    sessions.delete(sessionId)
  }
}

function killAllSessions() {
  for (const [id] of sessions) {
    killSession(id)
  }
}

// === File Tree ===
interface TreeNode {
  name: string
  path: string
  isDir: boolean
  status: string
  children?: TreeNode[]
}

const IGNORED = new Set(['node_modules', '.git', 'dist', '.vite', '__pycache__', '.next', 'build', 'coverage'])

function buildFileTree(dir: string, relativeTo: string, gitStatuses: Map<string, string>, depth: number = 0): TreeNode[] {
  if (depth > 6) return []
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const nodes: TreeNode[] = []

    // Directories first, then files
    const dirs = entries.filter(e => e.isDirectory() && !e.name.startsWith('.') && !IGNORED.has(e.name))
    const files = entries.filter(e => e.isFile() && !e.name.startsWith('.'))

    for (const d of dirs.sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = path.join(dir, d.name)
      const relPath = path.relative(relativeTo, fullPath).replace(/\\/g, '/')
      const children = buildFileTree(fullPath, relativeTo, gitStatuses, depth + 1)
      // Determine dir status from children
      const hasChanges = children.some(c => c.status !== 'clean' || (c.children?.some(cc => cc.status !== 'clean')))
      nodes.push({
        name: d.name,
        path: relPath,
        isDir: true,
        status: hasChanges ? 'modified' : 'clean',
        children,
      })
    }

    for (const f of files.sort((a, b) => a.name.localeCompare(b.name))) {
      const fullPath = path.join(dir, f.name)
      const relPath = path.relative(relativeTo, fullPath).replace(/\\/g, '/')
      nodes.push({
        name: f.name,
        path: relPath,
        isDir: false,
        status: gitStatuses.get(relPath) || 'clean',
      })
    }

    return nodes
  } catch {
    return []
  }
}

function getFileTree(cwd: string): TreeNode[] {
  // Get git statuses
  const gitStatuses = new Map<string, string>()
  try {
    const output = execSync('git status --porcelain', { cwd, encoding: 'utf-8', timeout: 5000 })
    for (const line of output.trim().split('\n')) {
      if (!line.trim()) continue
      const statusCode = line.substring(0, 2).trim()
      const fileName = line.substring(3).replace(/\\/g, '/')
      if (statusCode === '??' || statusCode === 'A') gitStatuses.set(fileName, 'untracked')
      else if (statusCode.includes('M')) gitStatuses.set(fileName, 'modified')
      else if (statusCode.includes('D')) gitStatuses.set(fileName, 'deleted')
      else if (statusCode.includes('A')) gitStatuses.set(fileName, 'added')
      else if (statusCode.includes('R')) gitStatuses.set(fileName, 'modified')
    }
  } catch {}

  return buildFileTree(cwd, cwd, gitStatuses)
}

// === Memory ===
function findClaudeMemoryDir(cwd: string): string | null {
  const homeDir = process.env.HOME || process.env.USERPROFILE || ''
  const claudeDir = path.join(homeDir, '.claude', 'projects')

  if (!fs.existsSync(claudeDir)) return null

  // Claude Code sanitizes paths: C:\Users\foo\bar → C--Users-foo-bar
  const sanitized = cwd.replace(/[:\\/]/g, '-').replace(/^-/, '')

  // Try exact match first
  const exactDir = path.join(claudeDir, sanitized, 'memory')
  if (fs.existsSync(exactDir)) return exactDir

  // Try case-insensitive scan
  try {
    const entries = fs.readdirSync(claudeDir)
    for (const entry of entries) {
      if (entry.toLowerCase() === sanitized.toLowerCase()) {
        const memDir = path.join(claudeDir, entry, 'memory')
        if (fs.existsSync(memDir)) return memDir
      }
    }
  } catch {}

  return null
}

function readMemories(cwd: string): { name: string; description: string; file: string; content: string }[] {
  const memDir = findClaudeMemoryDir(cwd)
  if (!memDir) return []

  const indexPath = path.join(memDir, 'MEMORY.md')
  if (!fs.existsSync(indexPath)) return []

  try {
    const memories: { name: string; description: string; file: string; content: string }[] = []
    const files = fs.readdirSync(memDir).filter(f => f.endsWith('.md') && f !== 'MEMORY.md')

    for (const file of files) {
      const content = fs.readFileSync(path.join(memDir, file), 'utf-8')
      // Parse frontmatter
      const fmMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
      if (fmMatch) {
        const fm = fmMatch[1]
        const nameMatch = fm.match(/name:\s*(.+)/)
        const descMatch = fm.match(/description:\s*(.+)/)
        memories.push({
          name: nameMatch?.[1] || file,
          description: descMatch?.[1] || '',
          file,
          content: fmMatch[2].trim(),
        })
      } else {
        memories.push({ name: file, description: '', file, content: content.trim() })
      }
    }

    return memories
  } catch {
    return []
  }
}

function saveMemoryFile(cwd: string, fileName: string, content: string): boolean {
  const memDir = findClaudeMemoryDir(cwd)
  if (!memDir) return false

  try {
    fs.writeFileSync(path.join(memDir, fileName), content, 'utf-8')
    return true
  } catch {
    return false
  }
}

// === IPC handlers ===

// Multi-session terminal management
ipcMain.handle('session:create', (_event, cwd: string, label?: string) => {
  const id = spawnSession(cwd, label)
  return { id, cwd, label: label || path.basename(cwd) }
})

ipcMain.handle('session:write', (_event, sessionId: string, data: string) => {
  const session = sessions.get(sessionId)
  if (session) {
    session.pty.write(data)
    return true
  }
  return false
})

ipcMain.handle('session:resize', (_event, sessionId: string, cols: number, rows: number) => {
  const session = sessions.get(sessionId)
  if (session) {
    session.pty.resize(cols, rows)
  }
})

ipcMain.handle('session:close', (_event, sessionId: string) => {
  killSession(sessionId)
  return true
})

ipcMain.handle('session:list', () => {
  return Array.from(sessions.values()).map(s => ({ id: s.id, cwd: s.cwd, label: s.label }))
})


ipcMain.handle('git:status', (_event, cwd: string) => {
  return getFileTree(cwd)
})

// List single directory level (fast, for folder navigation)
ipcMain.handle('fs:listdir', (_event, dir: string) => {
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const IGNORED = new Set(['node_modules', '.git', 'dist', '.vite', '__pycache__', '.next', 'build', 'coverage', '$Recycle.Bin', 'System Volume Information', 'Recovery', 'ProgramData'])
    const result: { name: string; isDir: boolean }[] = []
    for (const e of entries) {
      if (e.name.startsWith('.') || IGNORED.has(e.name)) continue
      result.push({ name: e.name, isDir: e.isDirectory() })
    }
    result.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1
      return a.name.localeCompare(b.name)
    })
    return result
  } catch {
    return []
  }
})

ipcMain.handle('system:drives', () => {
  if (process.platform === 'win32') {
    try {
      const output = execSync('wmic logicaldisk get name', { encoding: 'utf-8', timeout: 5000 })
      return output.split('\n')
        .map(l => l.trim())
        .filter(l => /^[A-Z]:$/.test(l))
        .map(d => d + '\\')
    } catch {
      return ['C:\\']
    }
  }
  return ['/']
})

ipcMain.handle('memory:read', (_event, cwd: string) => {
  return readMemories(cwd)
})

ipcMain.handle('memory:save', (_event, cwd: string, fileName: string, content: string) => {
  return saveMemoryFile(cwd, fileName, content)
})

ipcMain.handle('memory:delete', (_event, cwd: string, fileName: string) => {
  const memDir = findClaudeMemoryDir(cwd)
  if (!memDir) return false
  try {
    const filePath = path.join(memDir, fileName)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
      return true
    }
  } catch {}
  return false
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  killAllSessions()
  app.quit()
})
