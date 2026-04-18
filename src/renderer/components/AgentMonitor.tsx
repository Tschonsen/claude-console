import React from 'react'

export interface AgentInfo {
  id: string
  name: string
  status: 'running' | 'completed' | 'error'
  startTime: number
  description?: string
}

interface AgentMonitorProps {
  agents: AgentInfo[]
  onCancelAgent?: (id: string) => void
}

function elapsed(startTime: number): string {
  const s = Math.floor((Date.now() - startTime) / 1000)
  if (s < 60) return `${s}s`
  return `${Math.floor(s / 60)}m ${s % 60}s`
}

export default function AgentMonitor({ agents, onCancelAgent }: AgentMonitorProps) {
  if (agents.length === 0) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-dim)', fontSize: 11 }}>
        No agents running. Agents will appear here when Claude spawns subagents.
      </div>
    )
  }

  const running = agents.filter(a => a.status === 'running')
  const done = agents.filter(a => a.status !== 'running')

  return (
    <div style={{ padding: 4, overflow: 'auto', fontSize: 12 }}>
      {running.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Active ({running.length})
          </div>
          {running.map(agent => (
            <div key={agent.id} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 8px', margin: '2px 0',
              background: 'rgba(74, 158, 255, 0.08)',
              borderRadius: 4, borderLeft: '3px solid var(--accent-blue)',
            }}>
              <div style={{
                width: 6, height: 6, borderRadius: '50%',
                background: 'var(--accent-blue)',
                animation: 'pulse 1.5s infinite',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{agent.name}</div>
                {agent.description && (
                  <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 1 }}>{agent.description}</div>
                )}
              </div>
              <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{elapsed(agent.startTime)}</span>
              {onCancelAgent && (
                <button
                  onClick={() => onCancelAgent(agent.id)}
                  style={{
                    background: 'none', border: '1px solid var(--accent-red)',
                    borderRadius: 3, color: 'var(--accent-red)',
                    fontSize: 10, padding: '2px 6px', cursor: 'pointer',
                  }}
                >
                  Stop
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Completed ({done.length})
          </div>
          {done.slice(-10).reverse().map(agent => (
            <div key={agent.id} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '4px 8px', margin: '1px 0',
              opacity: 0.6, borderRadius: 4,
              borderLeft: `3px solid ${agent.status === 'completed' ? 'var(--accent-green)' : 'var(--accent-red)'}`,
            }}>
              <span style={{ fontSize: 10 }}>{agent.status === 'completed' ? '✓' : '✕'}</span>
              <span style={{ flex: 1, color: 'var(--text-secondary)' }}>{agent.name}</span>
              {agent.description && (
                <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>{agent.description}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
