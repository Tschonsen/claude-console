import React, { useState, useEffect } from 'react'

interface FileTreeProps {
  cwd: string
}

interface FileEntry {
  name: string
  status: 'modified' | 'added' | 'deleted' | 'untracked' | 'clean'
}

export default function FileTree({ cwd }: FileTreeProps) {
  const [files, setFiles] = useState<FileEntry[]>([])

  // In a real implementation, this would use IPC to run git status
  // For now, show placeholder
  useEffect(() => {
    setFiles([
      { name: 'Waiting for Claude to start...', status: 'clean' },
    ])
  }, [cwd])

  const statusIcon = (status: FileEntry['status']) => {
    switch (status) {
      case 'modified': return 'M'
      case 'added': return 'A'
      case 'deleted': return 'D'
      case 'untracked': return '?'
      default: return ' '
    }
  }

  const statusClass = (status: FileEntry['status']) => {
    switch (status) {
      case 'modified': return 'file-modified'
      case 'added': return 'file-added'
      case 'deleted': return 'file-deleted'
      default: return ''
    }
  }

  return (
    <div className="file-tree">
      {files.map((f, i) => (
        <div key={i} className={`file-item ${statusClass(f.status)}`}>
          <span style={{ opacity: 0.5, marginRight: 8 }}>{statusIcon(f.status)}</span>
          {f.name}
        </div>
      ))}
    </div>
  )
}
