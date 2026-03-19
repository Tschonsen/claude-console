import React, { useState, useEffect, useRef, useCallback } from 'react'
import FileTree from './components/FileTree'
import NotesPanel from './components/NotesPanel'
import MemoryViewer from './components/MemoryViewer'
import ContextMeter from './components/ContextMeter'
import ModeSelector, { MODES } from './components/ModeSelector'

// Type declaration for the preload API
declare global {
  interface Window {
    claude: {
      start: (cwd: string) => Promise<boolean>
      send: (input: string) => Promise<boolean>
      stop: () => Promise<boolean>
      isRunning: () => Promise<boolean>
      onStdout: (cb: (data: string) => void) => void
      onStderr: (cb: (data: string) => void) => void
      onExit: (cb: (code: number | null) => void) => void
      removeAllListeners: () => void
    }
  }
}

export default function App() {
  const [output, setOutput] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [isThinking, setIsThinking] = useState(false)
  const [thinkingText, setThinkingText] = useState('')
  const [cwd, setCwd] = useState('C:\\Users\\wirsc\\Desktop')
  const [activeMode, setActiveMode] = useState('chat')
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Connect to Claude process output
  useEffect(() => {
    if (!window.claude) return

    window.claude.onStdout((data) => {
      // Parse thinking state
      if (data.includes('Thinking') || data.includes('Pondering') || data.includes('Analyzing')) {
        setIsThinking(true)
        setThinkingText(data.trim())
      } else if (data.includes('─') || data.length > 20) {
        setIsThinking(false)
      }

      setOutput(prev => [...prev, data])
    })

    window.claude.onStderr((data) => {
      setOutput(prev => [...prev, `⚠ ${data}`])
    })

    window.claude.onExit((code) => {
      setOutput(prev => [...prev, `\n[Claude exited with code ${code}]\n`])
      setIsRunning(false)
      setIsThinking(false)
    })

    return () => window.claude.removeAllListeners()
  }, [])

  // Auto-scroll terminal
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight
    }
  }, [output])

  const startClaude = useCallback(async () => {
    if (!window.claude) return
    setOutput([`Starting Claude Code in ${cwd}...\n`])
    await window.claude.start(cwd)
    setIsRunning(true)
    inputRef.current?.focus()
  }, [cwd])

  const sendInput = useCallback(async () => {
    if (!input.trim() || !window.claude) return
    const mode = MODES.find(m => m.id === activeMode)
    const prefix = mode?.prefix || ''
    const fullMessage = prefix + input
    setOutput(prev => [...prev, `> ${input}\n`])
    await window.claude.send(fullMessage)
    setInput('')
  }, [input, activeMode])

  const sendAction = useCallback(async (action: string) => {
    if (!window.claude) return
    setOutput(prev => [...prev, `[Action: ${action}]\n`])
    await window.claude.send(action)
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendInput()
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Top bar */}
      <div className="context-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>◆ Claude Console</span>
          <span>{isRunning ? '🟢 Connected' : '⚫ Disconnected'}</span>
          <span style={{ color: 'var(--text-dim)' }}>{cwd}</span>
        </div>
        <ContextMeter percent={0} />
      </div>

      {/* Mode selector */}
      {isRunning && (
        <ModeSelector activeMode={activeMode} onChange={setActiveMode} />
      )}

      {/* Thinking indicator */}
      {isThinking && (
        <div className="thinking-bar">
          <div className="thinking-dot" />
          <span>{thinkingText || 'Thinking...'}</span>
        </div>
      )}

      {/* Main layout */}
      <div className="app-layout">
        {/* Left sidebar — File tree */}
        <div className="sidebar-left">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Files</div>
            <FileTree cwd={cwd} />
          </div>
        </div>

        {/* Center — Terminal */}
        <div className="main-area">
          <div className="terminal-container">
            <div className="terminal-output" ref={outputRef}>
              {!isRunning ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-dim)' }}>
                  <div style={{ fontSize: 24, marginBottom: 12 }}>◆ Claude Console</div>
                  <div style={{ marginBottom: 20 }}>Custom wrapper for Claude Code CLI</div>
                  <input
                    type="text"
                    value={cwd}
                    onChange={(e) => setCwd(e.target.value)}
                    placeholder="Working directory..."
                    style={{
                      background: 'var(--bg-input)', border: '1px solid var(--border)',
                      borderRadius: 4, padding: '8px 12px', color: 'var(--text-primary)',
                      width: 400, marginBottom: 12, fontSize: 13, outline: 'none',
                    }}
                  />
                  <br />
                  <button className="btn btn-approve" onClick={startClaude} style={{ fontSize: 14, padding: '10px 24px' }}>
                    Start Claude Code
                  </button>
                </div>
              ) : (
                output.map((line, i) => <span key={i}>{line}</span>)
              )}
            </div>

            {isRunning && (
              <div className="terminal-input-row">
                <span style={{ color: MODES.find(m => m.id === activeMode)?.color || 'var(--accent-blue)', fontSize: 11 }}>
                  {MODES.find(m => m.id === activeMode)?.icon} {activeMode.toUpperCase()}
                </span>
                <span style={{ color: 'var(--text-dim)' }}>❯</span>
                <input
                  ref={inputRef}
                  className="terminal-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a message to Claude..."
                  autoFocus
                />
                <button className="btn" onClick={sendInput}>Send</button>
              </div>
            )}
          </div>
        </div>

        {/* Right sidebar — Notes + Memory */}
        <div className="sidebar-right">
          <div className="panel" style={{ flex: 1 }}>
            <div className="panel-header">Notes & Queue</div>
            <NotesPanel onSendNote={(note) => sendAction(note)} />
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
          <button className="btn btn-approve" onClick={() => sendAction('y')}>✅ Approve</button>
          <button className="btn btn-deny" onClick={() => sendAction('n')}>❌ Deny</button>
          <button className="btn btn-skip" onClick={() => sendAction('skip')}>⏭ Skip</button>
          <button className="btn" onClick={() => sendAction('y')} style={{ marginLeft: 12 }}>
            Approve All
          </button>
          <div style={{ flex: 1 }} />
          <button className="btn btn-deny" onClick={async () => { await window.claude?.stop(); setIsRunning(false) }}>
            Stop Claude
          </button>
        </div>
      )}
    </div>
  )
}
