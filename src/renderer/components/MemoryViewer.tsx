import React, { useState } from 'react'

interface MemoryViewerProps {
  cwd: string
}

export default function MemoryViewer({ cwd }: MemoryViewerProps) {
  const [memories, setMemories] = useState<{ name: string; description: string }[]>([
    { name: 'Loading...', description: 'Memory will load when Claude starts' },
  ])

  // In real implementation: read MEMORY.md from the project's .claude/ directory
  // via IPC to the main process

  return (
    <div className="memory-content">
      {memories.map((m, i) => (
        <div key={i} className="memory-item">
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 11 }}>
            {m.name}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', marginTop: 2 }}>
            {m.description}
          </div>
        </div>
      ))}
    </div>
  )
}
