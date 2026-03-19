import React, { useState, useCallback } from 'react'
import FileTree from './components/FileTree'
import NotesPanel from './components/NotesPanel'
import MemoryViewer from './components/MemoryViewer'
import ContextMeter from './components/ContextMeter'
import ModeSelector, { MODES } from './components/ModeSelector'
import TerminalComponent from './components/Terminal'

export default function App() {
  const [isRunning, setIsRunning] = useState(false)
  const [cwd, setCwd] = useState('C:\\Users\\wirsc\\Desktop')
  const [activeMode, setActiveMode] = useState('chat')

  const startClaude = useCallback(async () => {
    if (!window.terminal) return
    await window.terminal.start(cwd)
    setIsRunning(true)
  }, [cwd])

  const sendToTerminal = useCallback(async (text: string) => {
    if (!window.terminal) return
    await window.terminal.write(text + '\r')
  }, [])

  const sendWithMode = useCallback(async (text: string) => {
    const mode = MODES.find(m => m.id === activeMode)
    const prefix = mode?.prefix || ''
    await sendToTerminal(prefix + text)
  }, [activeMode, sendToTerminal])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Top bar */}
      <div className="context-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>◆ Claude Console</span>
          <span>{isRunning ? '🟢 Running' : '⚫ Stopped'}</span>
          <span style={{ color: 'var(--text-dim)' }}>{cwd}</span>
        </div>
        <ContextMeter percent={0} />
      </div>

      {/* Mode selector */}
      {isRunning && (
        <ModeSelector activeMode={activeMode} onChange={setActiveMode} />
      )}

      {/* Main layout */}
      <div className="app-layout">
        {/* Left sidebar */}
        <div className="sidebar-left">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Files</div>
            <FileTree cwd={cwd} />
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
            <TerminalComponent isRunning={isRunning} />
          )}
        </div>

        {/* Right sidebar */}
        <div className="sidebar-right">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Notes & Queue</div>
            <NotesPanel onSendNote={(note) => sendWithMode(note)} />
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
          <button className="btn btn-approve" onClick={() => sendToTerminal('y')}>✅ Approve</button>
          <button className="btn btn-deny" onClick={() => sendToTerminal('n')}>❌ Deny</button>
          <button className="btn btn-skip" onClick={() => sendToTerminal('\x03')}>⏭ Cancel</button>
          <div style={{ flex: 1 }} />
          <span style={{
            fontSize: 11, color: MODES.find(m => m.id === activeMode)?.color,
          }}>
            {MODES.find(m => m.id === activeMode)?.icon} {activeMode.toUpperCase()} mode
          </span>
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
