import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('terminal', {
  start: (cwd: string) => ipcRenderer.invoke('terminal:start', cwd),
  write: (data: string) => ipcRenderer.invoke('terminal:write', data),
  resize: (cols: number, rows: number) => ipcRenderer.invoke('terminal:resize', cols, rows),
  stop: () => ipcRenderer.invoke('terminal:stop'),
  isRunning: () => ipcRenderer.invoke('terminal:isRunning'),

  onData: (callback: (data: string) => void) => {
    ipcRenderer.on('terminal:data', (_event, data) => callback(data))
  },
  onExit: (callback: (code: number) => void) => {
    ipcRenderer.on('terminal:exit', (_event, code) => callback(code))
  },
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('terminal:data')
    ipcRenderer.removeAllListeners('terminal:exit')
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
