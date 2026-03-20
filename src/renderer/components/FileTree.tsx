import React, { useState, useEffect, useRef } from 'react'

interface FileTreeProps {
  cwd: string
  isRunning: boolean
  onFileClick?: (filePath: string) => void
  onFolderSelect?: (folderPath: string) => void
}

interface DirEntry {
  name: string
  isDir: boolean
}

interface TreeNode {
  name: string
  path: string
  isDir: boolean
  status: string
  children?: TreeNode[]
}

declare global {
  interface Window {
    git: {
      status: (cwd: string) => Promise<TreeNode[]>
      drives: () => Promise<string[]>
      listdir: (dir: string) => Promise<DirEntry[]>
    }
  }
}

// Lazy folder node — loads children on expand
function LazyFolder({ fullPath, name, depth, onFolderSelect, onFileClick, preExpand }: {
  fullPath: string; name: string; depth: number;
  onFolderSelect?: (p: string) => void;
  onFileClick?: (p: string) => void;
  preExpand?: string[];
}) {
  const shouldPreExpand = preExpand && preExpand.length > 0 && preExpand[0].toLowerCase() === name.toLowerCase()
  const [expanded, setExpanded] = useState(!!shouldPreExpand)
  const [children, setChildren] = useState<DirEntry[] | null>(null)
  const [loading, setLoading] = useState(false)

  const loadChildren = async () => {
    if (children !== null) return
    setLoading(true)
    try {
      const result = await window.git.listdir(fullPath)
      setChildren(result)
    } catch {
      setChildren([])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (shouldPreExpand) {
      loadChildren()
    }
  }, [])

  const toggle = async () => {
    if (!expanded) await loadChildren()
    setExpanded(!expanded)
  }

  const childPreExpand = shouldPreExpand ? preExpand!.slice(1) : undefined

  return (
    <div>
      <div
        className="file-item"
        onClick={toggle}
        onDoubleClick={() => onFolderSelect?.(fullPath)}
        style={{
          paddingLeft: depth * 14 + 4,
          cursor: 'pointer',
          color: 'var(--text-primary)',
        }}
        title="Click to expand · Double-click to select as project"
      >
        <span style={{ opacity: 0.5, marginRight: 6, fontSize: 10 }}>
          {loading ? '⏳' : expanded ? '▾' : '▸'}
        </span>
        <span style={{ marginRight: 6, fontSize: 11 }}>📁</span>
        {name}
      </div>
      {expanded && children && children.map((child, i) => {
        const childPath = fullPath.replace(/[/\\]$/, '') + '\\' + child.name
        if (child.isDir) {
          return (
            <LazyFolder
              key={i}
              fullPath={childPath}
              name={child.name}
              depth={depth + 1}
              onFolderSelect={onFolderSelect}
              onFileClick={onFileClick}
              preExpand={childPreExpand}
            />
          )
        }
        return (
          <div
            key={i}
            className="file-item"
            onClick={() => onFileClick?.(child.name)}
            style={{ paddingLeft: (depth + 1) * 14 + 4, cursor: 'pointer' }}
          >
            <span style={{ marginRight: 6, marginLeft: 16, fontSize: 11 }}>📄</span>
            <span style={{ color: 'var(--text-secondary)' }}>{child.name}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function FileTree({ cwd, isRunning, onFileClick, onFolderSelect }: FileTreeProps) {
  const [drives, setDrives] = useState<string[]>([])
  const [tree, setTree] = useState<TreeNode[]>([])
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Load drives on mount
  useEffect(() => {
    if (window.git?.drives) {
      window.git.drives().then(setDrives).catch(() => setDrives(['C:\\']))
    }
  }, [])

  // Load CWD tree when running (with git status)
  const refresh = async () => {
    if (!window.git || !isRunning) return
    try {
      const result = await window.git.status(cwd)
      setTree(result)
    } catch {
      setTree([])
    }
  }

  useEffect(() => {
    if (isRunning) {
      refresh()
      intervalRef.current = setInterval(refresh, 5000)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [cwd, isRunning])

  // Pre-expand path segments for the saved CWD
  const getPreExpandPath = (drive: string): string[] | undefined => {
    const savedCwd = localStorage.getItem('claude-console-cwd')
    if (!savedCwd) return undefined
    const normalized = savedCwd.replace(/\//g, '\\')
    if (!normalized.toLowerCase().startsWith(drive.replace(/[\\]$/, '').toLowerCase())) return undefined
    const rest = normalized.substring(drive.replace(/[\\]$/, '').length)
    return rest.split('\\').filter(s => s.length > 0)
  }

  // When not running: show drive/folder picker
  if (!isRunning) {
    return (
      <div className="file-tree">
        {drives.map(drive => (
          <LazyFolder
            key={drive}
            fullPath={drive}
            name={drive}
            depth={0}
            onFolderSelect={onFolderSelect}
            onFileClick={onFileClick}
            preExpand={getPreExpandPath(drive)}
          />
        ))}
      </div>
    )
  }

  // When running: show project files with git status
  return (
    <div className="file-tree">
      <div style={{ padding: '4px 8px', fontSize: 10, color: 'var(--text-dim)', borderBottom: '1px solid var(--border)' }}>
        {cwd}
      </div>
      {tree.map((node, i) => (
        <LazyFolder
          key={i}
          fullPath={cwd.replace(/[/\\]$/, '') + '\\' + node.name}
          name={node.name}
          depth={0}
          onFolderSelect={onFolderSelect}
          onFileClick={onFileClick}
        />
      ))}
    </div>
  )
}
