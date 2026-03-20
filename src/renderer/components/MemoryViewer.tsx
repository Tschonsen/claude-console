import React, { useState, useEffect } from 'react'

interface MemoryViewerProps {
  cwd: string
}

interface MemoryEntry {
  name: string
  description: string
  file: string
  content: string
}

declare global {
  interface Window {
    memory: {
      read: (cwd: string) => Promise<MemoryEntry[]>
      save: (cwd: string, fileName: string, content: string) => Promise<boolean>
      delete: (cwd: string, fileName: string) => Promise<boolean>
    }
  }
}

export default function MemoryViewer({ cwd }: MemoryViewerProps) {
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const loadMemories = async () => {
    if (!window.memory) return
    try {
      const result = await window.memory.read(cwd)
      setMemories(result)
    } catch {
      setMemories([])
    }
  }

  useEffect(() => {
    loadMemories()
  }, [cwd])

  const startEdit = (m: MemoryEntry) => {
    setEditing(m.file)
    setEditContent(m.content)
    setExpanded(m.file)
  }

  const saveEdit = async (m: MemoryEntry) => {
    if (!window.memory) return
    const fullContent = `---\nname: ${m.name}\ndescription: ${m.description}\ntype: project\n---\n\n${editContent}`
    await window.memory.save(cwd, m.file, fullContent)
    setEditing(null)
    loadMemories()
  }

  const deleteMemory = async (m: MemoryEntry) => {
    if (!window.memory) return
    await window.memory.delete(cwd, m.file)
    setExpanded(null)
    setEditing(null)
    loadMemories()
  }

  const toggleExpand = (file: string) => {
    setExpanded(expanded === file ? null : file)
  }

  const filtered = memories.filter(m => {
    if (!search) return true
    const s = search.toLowerCase()
    return m.name.toLowerCase().includes(s) ||
      m.description.toLowerCase().includes(s) ||
      m.content.toLowerCase().includes(s)
  })

  return (
    <div className="memory-content">
      {/* Search */}
      <div style={{ padding: '4px 0 4px 0', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search memories..."
          style={{
            width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border)',
            borderRadius: 3, padding: '3px 6px', color: 'var(--text-primary)',
            fontSize: 10, outline: 'none',
          }}
        />
      </div>

      {filtered.length === 0 && (
        <div style={{ padding: 8, fontSize: 11, color: 'var(--text-dim)', textAlign: 'center' }}>
          {memories.length === 0 ? 'No memories found' : 'No matches'}
        </div>
      )}

      {filtered.map((m) => (
        <div key={m.file} className="memory-item">
          <div
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
            onClick={() => toggleExpand(m.file)}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 11 }}>
                {expanded === m.file ? '▾' : '▸'} {m.name}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 2, paddingLeft: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {m.description}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
              <button
                onClick={(e) => { e.stopPropagation(); startEdit(m) }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-blue)', fontSize: 10, padding: '2px 4px' }}
                title="Edit"
              >
                ✎
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); deleteMemory(m) }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-red)', fontSize: 10, padding: '2px 4px' }}
                title="Delete"
              >
                ✕
              </button>
            </div>
          </div>

          {expanded === m.file && editing !== m.file && (
            <div style={{
              marginTop: 4, padding: 6, background: 'var(--bg-secondary)',
              borderRadius: 3, fontSize: 10, color: 'var(--text-secondary)',
              whiteSpace: 'pre-wrap', maxHeight: 150, overflowY: 'auto',
            }}>
              {m.content}
            </div>
          )}

          {editing === m.file && (
            <div style={{ marginTop: 4 }}>
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                style={{
                  width: '100%', minHeight: 80, background: 'var(--bg-input)',
                  border: '1px solid var(--accent-blue)', borderRadius: 3,
                  color: 'var(--text-primary)', fontSize: 10, padding: 6,
                  fontFamily: 'Cascadia Code, monospace', resize: 'vertical',
                  outline: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                <button className="btn btn-approve" style={{ fontSize: 10, padding: '2px 8px' }} onClick={() => saveEdit(m)}>Save</button>
                <button className="btn" style={{ fontSize: 10, padding: '2px 8px' }} onClick={() => setEditing(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      ))}
      <button
        onClick={loadMemories}
        style={{
          width: '100%', marginTop: 4, background: 'none', border: '1px solid var(--border)',
          borderRadius: 3, color: 'var(--text-dim)', fontSize: 10, padding: '3px 0',
          cursor: 'pointer',
        }}
      >
        ↻ Refresh
      </button>
    </div>
  )
}
