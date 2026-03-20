import React, { useState, useCallback, useRef } from 'react'
import FileTree from './components/FileTree'
import NotesPanel, { Note } from './components/NotesPanel'
import MemoryViewer from './components/MemoryViewer'
import ContextMeter from './components/ContextMeter'
import ModeSelector, { MODES } from './components/ModeSelector'
import TerminalComponent from './components/Terminal'

// Direct PTY write helper — bypasses React state
async function ptyWrite(data: string): Promise<boolean> {
  try {
    const result = await window.terminal.write(data)
    console.log('[CC] ptyWrite sent:', JSON.stringify(data), 'result:', result)
    return result
  } catch (err) {
    console.error('[CC] ptyWrite error:', err)
    return false
  }
}

export default function App() {
  const [isRunning, setIsRunning] = useState(false)
  const [cwd, setCwd] = useState(() => {
    return localStorage.getItem('claude-console-cwd') || 'C:\\'
  })
  const [activeMode, setActiveMode] = useState('chat')
  const [notes, setNotes] = useState<Note[]>([])
  const [isThinking, setIsThinking] = useState(false)
  const [contextPercent, setContextPercent] = useState(0)
  const [lastAction, setLastAction] = useState('')

  const startClaude = useCallback(async () => {
    if (!window.terminal) return
    localStorage.setItem('claude-console-cwd', cwd)
    await window.terminal.start(cwd)
    setIsRunning(true)
  }, [cwd])

  const sendToTerminal = useCallback(async (text: string) => {
    await ptyWrite(text + '\r')
  }, [])

  const sendWithMode = useCallback(async (text: string) => {
    // Read modes fresh from localStorage to get latest custom prefixes
    let modes = MODES
    try {
      const saved = localStorage.getItem('claude-console-modes')
      if (saved) modes = JSON.parse(saved)
    } catch {}
    const mode = modes.find((m: any) => m.id === activeMode)
    const prefix = mode?.prefix || ''
    await ptyWrite(prefix + text + '\r')
  }, [activeMode])

  const handleAction = useCallback(async (action: string, data: string) => {
    setLastAction(action)
    await ptyWrite(data)
    setTimeout(() => setLastAction(''), 1000)
  }, [])

  const handleFileClick = useCallback(async (filePath: string) => {
    console.log('FILE CLICKED:', filePath)
    await ptyWrite(filePath)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Top bar */}
      <div className="context-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>◆ Claude Console</span>
          <span>{isRunning ? '🟢 Running' : '⚫ Stopped'}</span>
          <span style={{ color: 'var(--text-dim)' }}>{cwd}</span>
        </div>
        <ContextMeter percent={contextPercent} />
      </div>

      {/* Mode selector */}
      {isRunning && (
        <ModeSelector activeMode={activeMode} onChange={(modeId) => {
          setActiveMode(modeId)
          // Send mode instruction to Claude
          let modes = MODES
          try {
            const saved = localStorage.getItem('claude-console-modes')
            if (saved) modes = JSON.parse(saved)
          } catch {}
          const mode = modes.find((m: any) => m.id === modeId)
          if (mode?.prefix) ptyWrite(mode.prefix + '\r')
        }} />
      )}

      {/* Thinking indicator */}
      {isRunning && isThinking && (
        <div className="thinking-bar">
          <div className="thinking-dot" />
          <span>Claude is thinking...</span>
        </div>
      )}

      {/* Main layout */}
      <div className="app-layout">
        {/* Left sidebar */}
        <div className="sidebar-left">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Files</div>
            <FileTree cwd={cwd} isRunning={isRunning} onFileClick={handleFileClick} onFolderSelect={(p) => setCwd(p)} />
          </div>
        </div>

        {/* Center — Real terminal */}
        <div className="main-area">
          {!isRunning ? (
            <div style={{
              flex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              background: 'var(--terminal-bg)',
            }}>
              <div style={{ fontSize: 32, marginBottom: 8, color: 'var(--accent-blue)' }}>◆</div>
              <div style={{ fontSize: 20, marginBottom: 4, color: 'var(--text-primary)' }}>Claude Console</div>
              <div style={{ fontSize: 13, marginBottom: 24, color: 'var(--text-dim)' }}>Desktop wrapper for Claude Code</div>
              <input
                type="text"
                value={cwd}
                onChange={(e) => setCwd(e.target.value)}
                placeholder="Working directory..."
                style={{
                  background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 4, padding: '10px 14px', color: 'var(--text-primary)',
                  width: 450, marginBottom: 16, fontSize: 13, outline: 'none',
                  textAlign: 'center',
                }}
              />
              <button
                className="btn btn-approve"
                onClick={startClaude}
                style={{ fontSize: 14, padding: '10px 32px' }}
              >
                Start Claude Code
              </button>
            </div>
          ) : (
            <TerminalComponent
              isRunning={isRunning}
              onThinkingChange={setIsThinking}
              onContextChange={setContextPercent}
            />
          )}
        </div>

        {/* Right sidebar */}
        <div className="sidebar-right">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Notes & Queue</div>
            <NotesPanel onSendNote={(note) => sendWithMode(note)} onNotesChange={setNotes} />
          </div>
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Memory</div>
            <MemoryViewer cwd={cwd} />
          </div>
        </div>
      </div>

      {/* Bottom action bar */}
      {isRunning && (
        <div className="action-bar">
          <button
            className="btn btn-approve"
            style={lastAction === 'approve' ? { outline: '2px solid var(--accent-green)' } : {}}
            onClick={() => handleAction('approve', '\r')}
          >
            ✅ Approve
          </button>
          <button
            className="btn btn-approve"
            style={lastAction === 'approve-all' ? { outline: '2px solid var(--accent-green)' } : {}}
            onClick={() => handleAction('approve-all', '\x1b[B\r')}
          >
            ✅✅ Approve All
          </button>
          <button
            className="btn btn-deny"
            style={lastAction === 'deny' ? { outline: '2px solid var(--accent-red)' } : {}}
            onClick={() => handleAction('deny', '\x1b[B\x1b[B\r')}
          >
            ❌ Deny
          </button>
          <button
            className="btn btn-skip"
            style={lastAction === 'cancel' ? { outline: '2px solid var(--accent-yellow)' } : {}}
            onClick={() => handleAction('cancel', '\x1b')}
          >
            ⏭ Cancel
          </button>
          <div style={{ flex: 1 }} />
          <button
            className="btn"
            style={{ fontSize: 11, padding: '4px 10px', borderColor: 'var(--accent-purple)', color: 'var(--accent-purple)' }}
            onClick={() => ptyWrite('Save your memory\r')}
          >
            💾 Save Memory
          </button>
          <div style={{ flex: 1 }} />
          <button className="btn btn-deny" onClick={async () => {
            await window.terminal?.stop()
            setIsRunning(false)
          }}>
            Stop
          </button>
        </div>
      )}
    </div>
  )
}
