import React from 'react'

export interface Mode {
  id: string
  label: string
  icon: string
  prefix: string  // prepended to messages when this mode is active
  color: string
}

export const MODES: Mode[] = [
  { id: 'chat',     label: 'Chat',     icon: '💬', prefix: '',                                          color: 'var(--accent-blue)' },
  { id: 'plan',     label: 'Plan',     icon: '📋', prefix: 'Focus on planning and architecture. ',      color: 'var(--accent-purple)' },
  { id: 'code',     label: 'Code',     icon: '⚡', prefix: 'Focus on writing code. ',                   color: 'var(--accent-green)' },
  { id: 'refactor', label: 'Refactor', icon: '♻️',  prefix: 'Focus on refactoring and code quality. ',   color: 'var(--accent-yellow)' },
  { id: 'audit',    label: 'Audit',    icon: '🔍', prefix: 'Focus on finding bugs and issues. ',        color: 'var(--accent-red)' },
  { id: 'fix',      label: 'Fix',      icon: '🔧', prefix: 'Focus on fixing this specific issue: ',     color: '#ff8c42' },
  { id: 'explain',  label: 'Explain',  icon: '📖', prefix: 'Explain clearly, don\'t change code. ',     color: '#42d4f4' },
  { id: 'test',     label: 'Test',     icon: '🧪', prefix: 'Focus on writing and running tests. ',      color: '#aaf255' },
]

interface ModeSelectorProps {
  activeMode: string
  onChange: (modeId: string) => void
}

export default function ModeSelector({ activeMode, onChange }: ModeSelectorProps) {
  return (
    <div style={{
      display: 'flex',
      gap: 2,
      padding: '4px 8px',
      background: 'var(--bg-primary)',
      borderBottom: '1px solid var(--border)',
    }}>
      {MODES.map(mode => {
        const isActive = activeMode === mode.id
        return (
          <button
            key={mode.id}
            onClick={() => onChange(mode.id)}
            title={mode.prefix || 'Default chat mode'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 10px',
              fontSize: 12,
              fontWeight: isActive ? 600 : 400,
              background: isActive ? `${mode.color}20` : 'transparent',
              border: `1px solid ${isActive ? mode.color : 'transparent'}`,
              borderRadius: 4,
              color: isActive ? mode.color : 'var(--text-dim)',
              cursor: 'pointer',
              transition: 'all 0.15s',
              userSelect: 'none' as const,
            }}
          >
            <span style={{ fontSize: 13 }}>{mode.icon}</span>
            {mode.label}
          </button>
        )
      })}
    </div>
  )
}
