import { contextBridge, ipcRenderer } from 'electron'

// Expose safe API to the React renderer
contextBridge.exposeInMainWorld('claude', {
  start: (cwd: string) => ipcRenderer.invoke('claude:start', cwd),
  send: (input: string) => ipcRenderer.invoke('claude:send', input),
  stop: () => ipcRenderer.invoke('claude:stop'),
  isRunning: () => ipcRenderer.invoke('claude:isRunning'),

  // Listen for Claude output
  onStdout: (callback: (data: string) => void) => {
    ipcRenderer.on('claude:stdout', (_event, data) => callback(data))
  },
  onStderr: (callback: (data: string) => void) => {
    ipcRenderer.on('claude:stderr', (_event, data) => callback(data))
  },
  onExit: (callback: (code: number | null) => void) => {
    ipcRenderer.on('claude:exit', (_event, code) => callback(code))
  },

  // Cleanup listeners
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('claude:stdout')
    ipcRenderer.removeAllListeners('claude:stderr')
    ipcRenderer.removeAllListeners('claude:exit')
  },
})
