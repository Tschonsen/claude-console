import React from 'react'

export interface CostData {
  totalCost: number
  inputTokens: number
  outputTokens: number
  cacheReads: number
  cacheWrites: number
  requestCount: number
}

export const emptyCost: CostData = {
  totalCost: 0, inputTokens: 0, outputTokens: 0,
  cacheReads: 0, cacheWrites: 0, requestCount: 0,
}

interface CostTrackerProps {
  cost: CostData
}

export default function CostTracker({ cost }: CostTrackerProps) {
  const formatCost = (n: number) => `$${n.toFixed(2)}`
  const formatTokens = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
      <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>{formatCost(cost.totalCost)}</span>
      {cost.requestCount > 0 && (
        <>
          <span style={{ color: 'var(--text-dim)' }}>
            {formatTokens(cost.inputTokens)}↑ {formatTokens(cost.outputTokens)}↓
          </span>
          {cost.cacheReads > 0 && (
            <span style={{ color: 'var(--accent-purple)', fontSize: 10 }}>
              cache: {formatTokens(cost.cacheReads)}
            </span>
          )}
          <span style={{ color: 'var(--text-dim)', fontSize: 10 }}>
            ({cost.requestCount} req)
          </span>
        </>
      )}
    </div>
  )
}
