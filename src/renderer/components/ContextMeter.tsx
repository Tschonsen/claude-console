import React from 'react'

interface ContextMeterProps {
  percent: number
}

export default function ContextMeter({ percent }: ContextMeterProps) {
  const color = percent > 80 ? 'var(--accent-red)'
    : percent > 60 ? 'var(--accent-yellow)'
    : 'var(--accent-blue)'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>Context</span>
      <div className="context-meter">
        <div className="context-meter-fill" style={{ width: `${percent}%`, background: color }} />
      </div>
      <span style={{ fontSize: 11, color }}>{percent}%</span>
    </div>
  )
}
