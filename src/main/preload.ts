import { contextBridge, ipcRenderer } from 'electron'

// Unified session-based API
contextBridge.exposeInMainWorld('sessions', {
  create: (cwd: string, label?: string) => ipcRenderer.invoke('session:create', cwd, label),
  write: (sessionId: string, data: string) => ipcRenderer.invoke('session:write', sessionId, data),
  resize: (sessionId: string, cols: number, rows: number) => ipcRenderer.invoke('session:resize', sessionId, cols, rows),
  close: (sessionId: string) => ipcRenderer.invoke('session:close', sessionId),
  list: () => ipcRenderer.invoke('session:list'),

  onData: (callback: (sessionId: string, data: string) => void) => {
    const handler = (_event: any, sessionId: string, data: string) => callback(sessionId, data)
    ipcRenderer.on('terminal:data', handler)
    // Return cleanup function
    return () => ipcRenderer.removeListener('terminal:data', handler)
  },
  onExit: (callback: (sessionId: string, code: number) => void) => {
    const handler = (_event: any, sessionId: string, code: number) => callback(sessionId, code)
    ipcRenderer.on('terminal:exit', handler)
    return () => ipcRenderer.removeListener('terminal:exit', handler)
  },
})

contextBridge.exposeInMainWorld('git', {
  status: (cwd: string) => ipcRenderer.invoke('git:status', cwd),
  drives: () => ipcRenderer.invoke('system:drives'),
  listdir: (dir: string) => ipcRenderer.invoke('fs:listdir', dir),
})

contextBridge.exposeInMainWorld('memory', {
  read: (cwd: string) => ipcRenderer.invoke('memory:read', cwd),
  save: (cwd: string, fileName: string, content: string) => ipcRenderer.invoke('memory:save', cwd, fileName, content),
  delete: (cwd: string, fileName: string) => ipcRenderer.invoke('memory:delete', cwd, fileName),
})
