import React, { useState, useCallback } from 'react'
import FileTree from './components/FileTree'
import NotesPanel, { Note } from './components/NotesPanel'
import MemoryViewer from './components/MemoryViewer'
import ContextMeter from './components/ContextMeter'
import ModeSelector, { MODES } from './components/ModeSelector'
import TerminalComponent from './components/Terminal'
import CostTracker, { CostData, emptyCost } from './components/CostTracker'
import ProgressBar, { ProgressData } from './components/ProgressBar'
import AgentMonitor, { AgentInfo } from './components/AgentMonitor'
import ApprovalQueue, { ApprovalItem } from './components/ApprovalQueue'
import DiffViewer, { DiffFile } from './components/DiffViewer'

interface SessionInfo {
  id: string
  cwd: string
  label: string
}

export default function App() {
  // Session state
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [activeSessionId, setActiveSessionId] = useState('')
  const [cwd, setCwd] = useState(() => localStorage.getItem('claude-console-cwd') || 'C:\\')

  // Mode & notes
  const [activeMode, setActiveMode] = useState('chat')
  const [notes, setNotes] = useState<Note[]>([])

  // Terminal state
  const [isThinking, setIsThinking] = useState(false)
  const [contextPercent, setContextPercent] = useState(0)
  const [lastAction, setLastAction] = useState('')

  // Phase 2 state
  const [cost, setCost] = useState<CostData>(emptyCost)
  const [progress, setProgress] = useState<ProgressData>({ label: '', current: 0, total: 0, active: false })
  const [agents, setAgents] = useState<AgentInfo[]>([])
  const [approvals, setApprovals] = useState<ApprovalItem[]>([])
  const [diffs, setDiffs] = useState<DiffFile[]>([])
  const [bottomTab, setBottomTab] = useState<'agents' | 'approvals' | 'diffs'>('agents')
  const [bottomPanelOpen, setBottomPanelOpen] = useState(true)

  const isRunning = sessions.length > 0

  // Helper: write to active session
  const ptyWrite = useCallback(async (data: string) => {
    if (!activeSessionId) return false
    try {
      return await window.sessions.write(activeSessionId, data)
    } catch (err) {
      console.error('[CC] ptyWrite error:', err)
      return false
    }
  }, [activeSessionId])

  // Create first session
  const startClaude = useCallback(async () => {
    localStorage.setItem('claude-console-cwd', cwd)
    try {
      const session = await window.sessions.create(cwd, `Session 1`)
      setSessions([session])
      setActiveSessionId(session.id)
    } catch (err) {
      console.error('[CC] Failed to create session:', err)
    }
  }, [cwd])

  // Add another session
  const addSession = useCallback(async () => {
    try {
      const session = await window.sessions.create(cwd, `Session ${sessions.length + 1}`)
      setSessions(prev => [...prev, session])
      setActiveSessionId(session.id)
    } catch (err) {
      console.error('[CC] Failed to add session:', err)
    }
  }, [cwd, sessions.length])

  // Close a session
  const closeSession = useCallback(async (sessionId: string) => {
    try {
      await window.sessions.close(sessionId)
    } catch {}
    setSessions(prev => {
      const next = prev.filter(s => s.id !== sessionId)
      if (activeSessionId === sessionId && next.length > 0) {
        setActiveSessionId(next[next.length - 1].id)
      } else if (next.length === 0) {
        setActiveSessionId('')
      }
      return next
    })
  }, [activeSessionId])

  const sendWithMode = useCallback(async (text: string) => {
    let modes = MODES
    try {
      const saved = localStorage.getItem('claude-console-modes')
      if (saved) modes = JSON.parse(saved)
    } catch {}
    const mode = modes.find((m: any) => m.id === activeMode)
    const prefix = mode?.prefix || ''
    await ptyWrite(prefix + text + '\r')
  }, [activeMode, ptyWrite])

  const handleAction = useCallback(async (action: string, data: string) => {
    setLastAction(action)
    await ptyWrite(data)
    setTimeout(() => setLastAction(''), 1000)
  }, [ptyWrite])

  const handleFileClick = useCallback(async (filePath: string) => {
    await ptyWrite(filePath)
  }, [ptyWrite])

  // Phase 2: Approval handling
  const handleApproval = useCallback(async (id: string, action: 'approve' | 'deny') => {
    setApprovals(prev => prev.map(a => a.id === id ? { ...a, status: action === 'approve' ? 'approved' : 'denied' } : a))
    await ptyWrite(action === 'approve' ? 'y\r' : 'n\r')
  }, [ptyWrite])

  const handleApproveAll = useCallback(async () => {
    setApprovals(prev => prev.map(a => a.status === 'pending' ? { ...a, status: 'approved' } : a))
    await ptyWrite('\x1b[B\r')
  }, [ptyWrite])

  const handleDiffAction = useCallback((id: string, action: 'approved' | 'rejected') => {
    setDiffs(prev => prev.map(d => d.id === id ? { ...d, status: action } : d))
  }, [])

  // Badge counts
  const pendingApprovals = approvals.filter(a => a.status === 'pending').length
  const runningAgents = agents.filter(a => a.status === 'running').length
  const pendingDiffs = diffs.filter(d => d.status === 'pending').length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Top bar */}
      <div className="context-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>◆ Claude Console</span>
          <span style={{ fontSize: 10 }}>{isRunning ? '🟢' : '⚫'}</span>
          <span style={{ color: 'var(--text-dim)' }}>{cwd}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {isRunning && <CostTracker cost={cost} />}
          <ContextMeter percent={contextPercent} />
        </div>
      </div>

      {/* Mode selector */}
      {isRunning && (
        <ModeSelector activeMode={activeMode} onChange={(modeId) => {
          setActiveMode(modeId)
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

      {/* Progress bar */}
      {isRunning && <ProgressBar progress={progress} />}

      {/* Session tabs */}
      {isRunning && (
        <div className="session-tabs">
          {sessions.map(s => (
            <div
              key={s.id}
              className={`session-tab ${s.id === activeSessionId ? 'active' : ''}`}
              onClick={() => setActiveSessionId(s.id)}
            >
              <span className="session-tab-dot" style={{
                background: s.id === activeSessionId ? 'var(--accent-green)' : 'var(--text-dim)',
              }} />
              <span>{s.label}</span>
              <span style={{ fontSize: 9, color: 'var(--text-dim)' }}>
                {s.cwd.split(/[/\\]/).filter(Boolean).pop()}
              </span>
              {sessions.length > 1 && (
                <button
                  className="session-tab-close"
                  onClick={(e) => { e.stopPropagation(); closeSession(s.id) }}
                >×</button>
              )}
            </div>
          ))}
          <button className="session-tab-add" onClick={addSession} title="New session">+</button>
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

        {/* Center */}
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
                type="text" value={cwd}
                onChange={(e) => setCwd(e.target.value)}
                placeholder="Working directory..."
                style={{
                  background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 4, padding: '10px 14px', color: 'var(--text-primary)',
                  width: 450, marginBottom: 16, fontSize: 13, outline: 'none', textAlign: 'center',
                }}
              />
              <button className="btn btn-approve" onClick={startClaude}
                style={{ fontSize: 14, padding: '10px 32px' }}>
                Start Claude Code
              </button>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Terminal */}
              <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                <TerminalComponent
                  sessionId={activeSessionId}
                  onThinkingChange={setIsThinking}
                  onContextChange={setContextPercent}
                  onCostUpdate={setCost}
                  onAgentUpdate={setAgents}
                  onApprovalDetected={(item) => {
                    setApprovals(prev => [...prev, item])
                    setBottomPanelOpen(true)
                    setBottomTab('approvals')
                  }}
                  onDiffDetected={(diff) => {
                    setDiffs(prev => [...prev, diff])
                  }}
                  onProgressUpdate={setProgress}
                />
              </div>

              {/* Bottom panel — Agents / Approvals / Diffs */}
              {bottomPanelOpen && (
                <div className="bottom-panel">
                  <div className="bottom-panel-tabs">
                    <button className={`bottom-tab ${bottomTab === 'agents' ? 'active' : ''}`}
                      onClick={() => setBottomTab('agents')}>
                      Agents {runningAgents > 0 && <span className="tab-badge agent-badge">{runningAgents}</span>}
                    </button>
                    <button className={`bottom-tab ${bottomTab === 'approvals' ? 'active' : ''}`}
                      onClick={() => setBottomTab('approvals')}>
                      Approvals {pendingApprovals > 0 && <span className="tab-badge approval-badge">{pendingApprovals}</span>}
                    </button>
                    <button className={`bottom-tab ${bottomTab === 'diffs' ? 'active' : ''}`}
                      onClick={() => setBottomTab('diffs')}>
                      Diffs {pendingDiffs > 0 && <span className="tab-badge diff-badge">{pendingDiffs}</span>}
                    </button>
                    <div style={{ flex: 1 }} />
                    <button className="bottom-tab" onClick={() => setBottomPanelOpen(false)}
                      style={{ fontSize: 14, padding: '2px 8px' }}>▼</button>
                  </div>
                  <div className="bottom-panel-content">
                    {bottomTab === 'agents' && (
                      <AgentMonitor agents={agents}
                        onCancelAgent={(id) => {
                          setAgents(prev => prev.map(a => a.id === id ? { ...a, status: 'error' } : a))
                          ptyWrite('\x03')
                        }} />
                    )}
                    {bottomTab === 'approvals' && (
                      <ApprovalQueue items={approvals}
                        onApprove={(id) => handleApproval(id, 'approve')}
                        onDeny={(id) => handleApproval(id, 'deny')}
                        onApproveAll={handleApproveAll} />
                    )}
                    {bottomTab === 'diffs' && (
                      <DiffViewer diffs={diffs}
                        onApproveFile={(id) => handleDiffAction(id, 'approved')}
                        onRejectFile={(id) => handleDiffAction(id, 'rejected')} />
                    )}
                  </div>
                </div>
              )}

              {/* Toggle when closed */}
              {!bottomPanelOpen && (
                <div className="bottom-panel-toggle" onClick={() => setBottomPanelOpen(true)}>
                  <span>▲ Panel</span>
                  {(runningAgents > 0 || pendingApprovals > 0 || pendingDiffs > 0) && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      {runningAgents > 0 && <span className="tab-badge agent-badge">{runningAgents}</span>}
                      {pendingApprovals > 0 && <span className="tab-badge approval-badge">{pendingApprovals}</span>}
                      {pendingDiffs > 0 && <span className="tab-badge diff-badge">{pendingDiffs}</span>}
                    </div>
                  )}
                </div>
              )}
            </div>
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
          <button className="btn btn-approve"
            style={lastAction === 'approve' ? { outline: '2px solid var(--accent-green)' } : {}}
            onClick={() => handleAction('approve', '\r')}>Approve</button>
          <button className="btn btn-approve"
            style={lastAction === 'approve-all' ? { outline: '2px solid var(--accent-green)' } : {}}
            onClick={() => handleAction('approve-all', '\x1b[B\r')}>Approve All</button>
          <button className="btn btn-deny"
            style={lastAction === 'deny' ? { outline: '2px solid var(--accent-red)' } : {}}
            onClick={() => handleAction('deny', '\x1b[B\x1b[B\r')}>Deny</button>
          <button className="btn btn-skip"
            style={lastAction === 'cancel' ? { outline: '2px solid var(--accent-yellow)' } : {}}
            onClick={() => handleAction('cancel', '\x1b')}>Cancel</button>
          <div style={{ flex: 1 }} />
          <button className="btn"
            style={{ fontSize: 11, padding: '4px 10px', borderColor: 'var(--accent-purple)', color: 'var(--accent-purple)' }}
            onClick={() => ptyWrite('Save your memory\r')}>Save Memory</button>
          <div style={{ flex: 1 }} />
          <button className="btn btn-deny" onClick={() => closeSession(activeSessionId)}>Stop</button>
        </div>
      )}
    </div>
  )
}
