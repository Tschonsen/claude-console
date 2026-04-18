import React, { useEffect, useState } from 'react'

export interface ProgressData {
  label: string
  current: number
  total: number
  active: boolean
}

interface ProgressBarProps {
  progress: ProgressData
}

export default function ProgressBar({ progress }: ProgressBarProps) {
  const [pulse, setPulse] = useState(false)

  useEffect(() => {
    if (progress.active) {
      setPulse(true)
      const t = setTimeout(() => setPulse(false), 300)
      return () => clearTimeout(t)
    }
  }, [progress.current, progress.active])

  if (!progress.active) return null

  const pct = progress.total > 0
    ? Math.min(100, Math.round((progress.current / progress.total) * 100))
    : -1 // indeterminate

  return (
    <div style={{
      padding: '4px 12px',
      background: 'rgba(168, 85, 247, 0.08)',
      borderBottom: '1px solid rgba(168, 85, 247, 0.2)',
      display: 'flex', alignItems: 'center', gap: 8,
      fontSize: 11, color: 'var(--accent-purple)',
    }}>
      <div style={{
        flex: 1, height: 3, background: 'var(--bg-input)',
        borderRadius: 2, overflow: 'hidden',
      }}>
        {pct >= 0 ? (
          <div style={{
            width: `${pct}%`, height: '100%',
            background: 'var(--accent-purple)',
            transition: 'width 0.3s ease',
            borderRadius: 2,
          }} />
        ) : (
          <div style={{
            width: '30%', height: '100%',
            background: 'var(--accent-purple)',
            borderRadius: 2,
            animation: 'indeterminate 1.5s infinite ease-in-out',
          }} />
        )}
      </div>
      <span style={{ whiteSpace: 'nowrap', opacity: pulse ? 1 : 0.7, transition: 'opacity 0.3s' }}>
        {progress.label}
        {pct >= 0 && ` (${pct}%)`}
      </span>
    </div>
  )
}
