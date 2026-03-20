import React, { useState, useEffect } from 'react'

export interface Note {
  id: number
  text: string
  type: 'question' | 'feedback' | 'reminder'
  sent: boolean
}

interface NotesPanelProps {
  onSendNote: (note: string) => void
  onNotesChange?: (notes: Note[]) => void
}

export default function NotesPanel({ onSendNote, onNotesChange }: NotesPanelProps) {
  const [notes, setNotes] = useState<Note[]>(() => {
    const saved = localStorage.getItem('claude-console-notes')
    return saved ? JSON.parse(saved) : []
  })
  const [input, setInput] = useState('')
  const [noteType, setNoteType] = useState<Note['type']>('reminder')

  // Persist notes & notify parent
  useEffect(() => {
    localStorage.setItem('claude-console-notes', JSON.stringify(notes))
    onNotesChange?.(notes)
  }, [notes, onNotesChange])

  const addNote = () => {
    if (!input.trim()) return
    const note: Note = {
      id: Date.now(),
      text: input.trim(),
      type: noteType,
      sent: false,
    }
    setNotes(prev => [...prev, note])
    setInput('')
  }

  const sendNote = (note: Note) => {
    const prefix = note.type === 'question' ? 'Question: '
      : note.type === 'feedback' ? 'Feedback: '
      : 'Reminder: '
    onSendNote(prefix + note.text)
    setNotes(prev => prev.map(n => n.id === note.id ? { ...n, sent: true } : n))
  }

  const deleteNote = (id: number) => {
    setNotes(prev => prev.filter(n => n.id !== id))
  }

  const typeColor = (type: Note['type']) => {
    switch (type) {
      case 'question': return 'var(--accent-blue)'
      case 'feedback': return 'var(--accent-yellow)'
      case 'reminder': return 'var(--accent-purple)'
    }
  }

  return (
    <div className="notes-area">
      {/* Note input */}
      <div style={{ padding: 4, borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
          {(['question', 'feedback', 'reminder'] as const).map(t => (
            <button
              key={t}
              className="btn"
              onClick={() => setNoteType(t)}
              style={{
                fontSize: 10, padding: '2px 8px',
                borderColor: noteType === t ? typeColor(t) : undefined,
                color: noteType === t ? typeColor(t) : undefined,
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addNote()}
            placeholder="Add a note..."
            style={{
              flex: 1, background: 'var(--bg-input)', border: '1px solid var(--border)',
              borderRadius: 3, padding: '4px 8px', color: 'var(--text-primary)',
              fontSize: 12, outline: 'none',
            }}
          />
          <button className="btn" onClick={addNote} style={{ fontSize: 11, padding: '4px 8px' }}>+</button>
        </div>
      </div>

      {/* Note list */}
      <div className="notes-queue">
        {notes.filter(n => !n.sent).map(note => (
          <div key={note.id} className="note-item" style={{ borderLeftColor: typeColor(note.type) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <span>{note.text}</span>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0, marginLeft: 8 }}>
                <button
                  onClick={() => sendNote(note)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--accent-green)', fontSize: 11,
                  }}
                  title="Send to Claude"
                >
                  ▶
                </button>
                <button
                  onClick={() => deleteNote(note.id)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--accent-red)', fontSize: 11,
                  }}
                  title="Delete"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        ))}
        {notes.filter(n => !n.sent).length === 0 && (
          <div style={{ padding: 8, fontSize: 11, color: 'var(--text-dim)', textAlign: 'center' }}>
            No notes yet. Add questions or reminders above.
          </div>
        )}
      </div>
    </div>
  )
}
