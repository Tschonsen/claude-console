import React, { useState } from 'react'

export interface DiffFile {
  id: string
  filePath: string
  timestamp: number
  hunks: DiffHunk[]
  status: 'pending' | 'approved' | 'rejected'
}

export interface DiffHunk {
  header: string
  lines: DiffLine[]
}

export interface DiffLine {
  type: 'add' | 'remove' | 'context'
  content: string
  oldNum?: number
  newNum?: number
}

interface DiffViewerProps {
  diffs: DiffFile[]
  onApproveFile?: (id: string) => void
  onRejectFile?: (id: string) => void
}

export default function DiffViewer({ diffs, onApproveFile, onRejectFile }: DiffViewerProps) {
  const [expandedFile, setExpandedFile] = useState<string | null>(null)

  if (diffs.length === 0) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-dim)', fontSize: 11 }}>
        No file changes detected yet. Diffs will appear here as Claude modifies files.
      </div>
    )
  }

  return (
    <div style={{ padding: 4, overflow: 'auto', fontSize: 12 }}>
      {diffs.map(diff => {
        const isExpanded = expandedFile === diff.id
        const adds = diff.hunks.reduce((sum, h) => sum + h.lines.filter(l => l.type === 'add').length, 0)
        const removes = diff.hunks.reduce((sum, h) => sum + h.lines.filter(l => l.type === 'remove').length, 0)

        return (
          <div key={diff.id} style={{
            margin: '2px 0', borderRadius: 4, overflow: 'hidden',
            border: `1px solid ${diff.status === 'pending' ? 'var(--border)' : diff.status === 'approved' ? 'rgba(0,214,143,0.3)' : 'rgba(255,71,87,0.3)'}`,
          }}>
            {/* File header */}
            <div
              onClick={() => setExpandedFile(isExpanded ? null : diff.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 8px', cursor: 'pointer',
                background: 'var(--bg-secondary)',
              }}
            >
              <span style={{ color: 'var(--text-dim)', fontSize: 10 }}>{isExpanded ? '▼' : '▶'}</span>
              <span style={{ flex: 1, fontFamily: 'monospace', fontSize: 11, color: 'var(--text-primary)' }}>
                {diff.filePath}
              </span>
              <span style={{ color: 'var(--accent-green)', fontSize: 10 }}>+{adds}</span>
              <span style={{ color: 'var(--accent-red)', fontSize: 10 }}>-{removes}</span>
              {diff.status === 'pending' && onApproveFile && onRejectFile && (
                <div style={{ display: 'flex', gap: 3 }}>
                  <button
                    onClick={(e) => { e.stopPropagation(); onApproveFile(diff.id) }}
                    style={{
                      background: 'rgba(0,214,143,0.15)', border: '1px solid var(--accent-green)',
                      borderRadius: 3, color: 'var(--accent-green)', fontSize: 9,
                      padding: '1px 6px', cursor: 'pointer',
                    }}
                  >✓</button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onRejectFile(diff.id) }}
                    style={{
                      background: 'rgba(255,71,87,0.15)', border: '1px solid var(--accent-red)',
                      borderRadius: 3, color: 'var(--accent-red)', fontSize: 9,
                      padding: '1px 6px', cursor: 'pointer',
                    }}
                  >✕</button>
                </div>
              )}
              {diff.status !== 'pending' && (
                <span style={{
                  fontSize: 9, padding: '1px 6px', borderRadius: 3,
                  background: diff.status === 'approved' ? 'rgba(0,214,143,0.15)' : 'rgba(255,71,87,0.15)',
                  color: diff.status === 'approved' ? 'var(--accent-green)' : 'var(--accent-red)',
                }}>
                  {diff.status}
                </span>
              )}
            </div>

            {/* Diff content */}
            {isExpanded && (
              <div style={{
                fontFamily: "'Cascadia Code', monospace", fontSize: 11,
                lineHeight: 1.5, background: 'var(--bg-panel)',
                maxHeight: 300, overflowY: 'auto',
              }}>
                {diff.hunks.map((hunk, hi) => (
                  <div key={hi}>
                    <div style={{
                      padding: '2px 8px', background: 'rgba(74,158,255,0.08)',
                      color: 'var(--accent-blue)', fontSize: 10,
                    }}>
                      {hunk.header}
                    </div>
                    {hunk.lines.map((line, li) => (
                      <div
                        key={li}
                        style={{
                          padding: '0 8px',
                          background: line.type === 'add' ? 'rgba(0,214,143,0.08)'
                            : line.type === 'remove' ? 'rgba(255,71,87,0.08)'
                            : 'transparent',
                          color: line.type === 'add' ? 'var(--accent-green)'
                            : line.type === 'remove' ? 'var(--accent-red)'
                            : 'var(--text-secondary)',
                          whiteSpace: 'pre',
                        }}
                      >
                        <span style={{ display: 'inline-block', width: 35, color: 'var(--text-dim)', fontSize: 10, textAlign: 'right', marginRight: 8, userSelect: 'none' }}>
                          {line.type === 'remove' ? (line.oldNum || '') : (line.newNum || '')}
                        </span>
                        <span style={{ userSelect: 'none', display: 'inline-block', width: 12 }}>
                          {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                        </span>
                        {line.content}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
