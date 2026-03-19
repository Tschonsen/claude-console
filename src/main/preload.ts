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
