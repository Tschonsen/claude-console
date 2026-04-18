import React from 'react'

export interface ApprovalItem {
  id: string
  tool: string
  description: string
  timestamp: number
  status: 'pending' | 'approved' | 'denied'
  filePath?: string
}

interface ApprovalQueueProps {
  items: ApprovalItem[]
  onApprove?: (id: string) => void
  onDeny?: (id: string) => void
  onApproveAll?: () => void
}

export default function ApprovalQueue({ items, onApprove, onDeny, onApproveAll }: ApprovalQueueProps) {
  const pending = items.filter(i => i.status === 'pending')
  const resolved = items.filter(i => i.status !== 'pending')

  if (items.length === 0) {
    return (
      <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-dim)', fontSize: 11 }}>
        No pending approvals. Tool calls requiring approval will appear here.
      </div>
    )
  }

  const toolIcon = (tool: string) => {
    if (/edit|write/i.test(tool)) return '✏️'
    if (/read/i.test(tool)) return '📄'
    if (/bash|exec|command/i.test(tool)) return '⚡'
    if (/glob|grep|search/i.test(tool)) return '🔍'
    if (/delete|remove/i.test(tool)) return '🗑️'
    return '🔧'
  }

  const toolColor = (tool: string) => {
    if (/edit|write/i.test(tool)) return 'var(--accent-yellow)'
    if (/bash|exec|command/i.test(tool)) return 'var(--accent-red)'
    if (/delete|remove/i.test(tool)) return 'var(--accent-red)'
    return 'var(--accent-blue)'
  }

  return (
    <div style={{ padding: 4, overflow: 'auto', fontSize: 12 }}>
      {pending.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '4px 8px',
          }}>
            <span style={{ fontSize: 10, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Pending ({pending.length})
            </span>
            {pending.length > 1 && onApproveAll && (
              <button
                onClick={onApproveAll}
                className="btn btn-approve"
                style={{ fontSize: 9, padding: '2px 6px' }}
              >
                Approve All
              </button>
            )}
          </div>
          {pending.map(item => (
            <div key={item.id} style={{
              padding: '6px 8px', margin: '2px 0',
              background: 'rgba(255, 193, 7, 0.06)',
              borderRadius: 4, borderLeft: `3px solid ${toolColor(item.tool)}`,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span>{toolIcon(item.tool)}</span>
                <span style={{ fontWeight: 500, color: toolColor(item.tool) }}>{item.tool}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4, wordBreak: 'break-all' }}>
                {item.description}
              </div>
              {item.filePath && (
                <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: 'monospace', marginBottom: 4 }}>
                  {item.filePath}
                </div>
              )}
              <div style={{ display: 'flex', gap: 4 }}>
                {onApprove && (
                  <button
                    onClick={() => onApprove(item.id)}
                    className="btn btn-approve"
                    style={{ fontSize: 10, padding: '2px 8px' }}
                  >
                    Approve
                  </button>
                )}
                {onDeny && (
                  <button
                    onClick={() => onDeny(item.id)}
                    className="btn btn-deny"
                    style={{ fontSize: 10, padding: '2px 8px' }}
                  >
                    Deny
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '4px 8px', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            History ({resolved.length})
          </div>
          {resolved.slice(-15).reverse().map(item => (
            <div key={item.id} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '3px 8px', margin: '1px 0', opacity: 0.5,
              borderRadius: 3,
              borderLeft: `3px solid ${item.status === 'approved' ? 'var(--accent-green)' : 'var(--accent-red)'}`,
            }}>
              <span style={{ fontSize: 10 }}>{item.status === 'approved' ? '✓' : '✕'}</span>
              <span style={{ fontSize: 10 }}>{toolIcon(item.tool)}</span>
              <span style={{ flex: 1, color: 'var(--text-dim)', fontSize: 11 }}>{item.tool}</span>
              <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>
                {item.description.slice(0, 40)}{item.description.length > 40 ? '…' : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
