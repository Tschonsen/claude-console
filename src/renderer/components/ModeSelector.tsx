import React, { useState, useEffect } from 'react'

export interface Mode {
  id: string
  label: string
  icon: string
  prefix: string
  color: string
}

const DEFAULT_MODES: Mode[] = [
  { id: 'chat',     label: 'Chat',     icon: '💬', prefix: '',                                          color: 'var(--accent-blue)' },
  { id: 'plan',     label: 'Plan',     icon: '📋', prefix: 'Focus on planning and architecture. ',      color: 'var(--accent-purple)' },
  { id: 'code',     label: 'Code',     icon: '⚡', prefix: 'Focus on writing code. ',                   color: 'var(--accent-green)' },
  { id: 'refactor', label: 'Refactor', icon: '♻️',  prefix: 'Focus on refactoring and code quality. ',   color: 'var(--accent-yellow)' },
  { id: 'audit',    label: 'Audit',    icon: '🔍', prefix: 'Focus on finding bugs and issues. ',        color: 'var(--accent-red)' },
  { id: 'fix',      label: 'Fix',      icon: '🔧', prefix: 'Focus on fixing this specific issue: ',     color: '#ff8c42' },
  { id: 'explain',  label: 'Explain',  icon: '📖', prefix: 'Explain clearly, don\'t change code. ',     color: '#42d4f4' },
  { id: 'test',     label: 'Test',     icon: '🧪', prefix: 'Focus on writing and running tests. ',      color: '#aaf255' },
]

function loadModes(): Mode[] {
  try {
    const saved = localStorage.getItem('claude-console-modes')
    if (saved) return JSON.parse(saved)
  } catch {}
  return DEFAULT_MODES
}

function saveModes(modes: Mode[]) {
  localStorage.setItem('claude-console-modes', JSON.stringify(modes))
}

export let MODES = loadModes()

interface ModeSelectorProps {
  activeMode: string
  onChange: (modeId: string) => void
}

export default function ModeSelector({ activeMode, onChange }: ModeSelectorProps) {
  const [modes, setModes] = useState<Mode[]>(loadModes)
  const [editingMode, setEditingMode] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ label: '', icon: '', prefix: '', color: '' })
  const [showAdd, setShowAdd] = useState(false)

  const updateModes = (updated: Mode[]) => {
    setModes(updated)
    saveModes(updated)
    MODES = updated
  }

  const startEdit = (e: React.MouseEvent, mode: Mode) => {
    e.preventDefault()
    e.stopPropagation()
    setEditingMode(mode.id)
    setEditForm({ label: mode.label, icon: mode.icon, prefix: mode.prefix, color: mode.color })
    setShowAdd(false)
  }

  const saveEdit = () => {
    if (!editingMode) return
    const updated = modes.map(m => m.id === editingMode ? { ...m, ...editForm } : m)
    updateModes(updated)
    setEditingMode(null)
  }

  const deleteMode = (modeId: string) => {
    if (modeId === 'chat') return // Can't delete chat
    const updated = modes.filter(m => m.id !== modeId)
    updateModes(updated)
    if (activeMode === modeId) onChange('chat')
    setEditingMode(null)
  }

  const resetMode = (modeId: string) => {
    const def = DEFAULT_MODES.find(m => m.id === modeId)
    if (def) setEditForm({ label: def.label, icon: def.icon, prefix: def.prefix, color: def.color })
  }

  const startAdd = () => {
    setShowAdd(true)
    setEditingMode(null)
    setEditForm({ label: '', icon: '🔌', prefix: '', color: 'var(--accent-blue)' })
  }

  const saveAdd = () => {
    if (!editForm.label.trim()) return
    const id = editForm.label.toLowerCase().replace(/\s+/g, '-')
    const newMode: Mode = { id, ...editForm }
    updateModes([...modes, newMode])
    setShowAdd(false)
  }

  return (
    <div style={{
      display: 'flex',
      gap: 2,
      padding: '4px 8px',
      background: 'var(--bg-primary)',
      borderBottom: '1px solid var(--border)',
      flexWrap: 'wrap',
      alignItems: 'center',
      position: 'relative',
      zIndex: 9999,
    }}>
      {modes.map(mode => {
        const isActive = activeMode === mode.id
        return (
          <button
            key={mode.id}
            onClick={() => onChange(mode.id)}
            onContextMenu={(e) => startEdit(e, mode)}
            title={`${mode.prefix || 'Default chat mode'}\nRight-click to edit`}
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

      {/* Add button */}
      <button
        onClick={startAdd}
        style={{
          padding: '4px 8px', fontSize: 12, background: 'transparent',
          border: '1px dashed var(--border)', borderRadius: 4,
          color: 'var(--text-dim)', cursor: 'pointer',
        }}
        title="Add custom mode"
      >
        +
      </button>

      {/* Edit popup */}
      {(editingMode || showAdd) && (
        <div style={{
          position: 'absolute', top: '100%', left: 8, zIndex: 999,
          background: 'var(--bg-panel)', border: '1px solid var(--accent-blue)',
          borderRadius: 6, padding: 12, minWidth: 320, marginTop: 4,
          boxShadow: '0 4px 16px rgba(0,0,0,0.6)', zIndex: 9999,
        }}>
          <div style={{ fontSize: 11, color: 'var(--text-primary)', fontWeight: 600, marginBottom: 8 }}>
            {showAdd ? 'New Mode' : `Edit: ${editForm.label}`}
          </div>

          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 2 }}>Label</div>
              <input
                value={editForm.label}
                onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                style={{
                  width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 3, padding: '4px 6px', color: 'var(--text-primary)', fontSize: 11, outline: 'none',
                }}
              />
            </div>
            <div style={{ width: 50 }}>
              <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 2 }}>Icon</div>
              <input
                value={editForm.icon}
                onChange={(e) => setEditForm({ ...editForm, icon: e.target.value })}
                style={{
                  width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
                  borderRadius: 3, padding: '4px 6px', color: 'var(--text-primary)', fontSize: 11, outline: 'none',
                  textAlign: 'center',
                }}
              />
            </div>
          </div>

          <div style={{ marginBottom: 6 }}>
            <div style={{ fontSize: 10, color: 'var(--text-dim)', marginBottom: 2 }}>Instruction (prepended to notes)</div>
            <textarea
              value={editForm.prefix}
              onChange={(e) => setEditForm({ ...editForm, prefix: e.target.value })}
              placeholder="e.g. Focus on security best practices. "
              style={{
                width: '100%', minHeight: 50, background: 'var(--bg-input)',
                border: '1px solid var(--border)', borderRadius: 3,
                color: 'var(--text-primary)', fontSize: 11, padding: 6,
                fontFamily: 'inherit', resize: 'vertical', outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button className="btn btn-approve" style={{ fontSize: 10, padding: '3px 10px' }}
              onClick={showAdd ? saveAdd : saveEdit}>{showAdd ? 'Add' : 'Save'}</button>
            <button className="btn" style={{ fontSize: 10, padding: '3px 10px' }}
              onClick={() => { setEditingMode(null); setShowAdd(false) }}>Cancel</button>
            {editingMode && DEFAULT_MODES.find(m => m.id === editingMode) && (
              <button className="btn" style={{ fontSize: 10, padding: '3px 10px' }}
                onClick={() => resetMode(editingMode)}>Reset</button>
            )}
            {editingMode && editingMode !== 'chat' && (
              <button className="btn btn-deny" style={{ fontSize: 10, padding: '3px 10px' }}
                onClick={() => deleteMode(editingMode)}>Delete</button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
