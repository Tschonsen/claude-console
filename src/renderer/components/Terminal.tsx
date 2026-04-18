import React, { useEffect, useRef, useCallback } from 'react'
import { Terminal as XTerm } from 'xterm'
import { FitAddon } from 'xterm-addon-fit'
import 'xterm/css/xterm.css'
import { CostData } from './CostTracker'
import { AgentInfo } from './AgentMonitor'
import { ApprovalItem } from './ApprovalQueue'
import { DiffFile, DiffHunk, DiffLine } from './DiffViewer'
import { ProgressData } from './ProgressBar'

declare global {
  interface Window {
    sessions: {
      create: (cwd: string, label?: string) => Promise<{ id: string; cwd: string; label: string }>
      write: (sessionId: string, data: string) => Promise<boolean>
      resize: (sessionId: string, cols: number, rows: number) => Promise<void>
      close: (sessionId: string) => Promise<boolean>
      list: () => Promise<{ id: string; cwd: string; label: string }[]>
      onData: (cb: (sessionId: string, data: string) => void) => () => void
      onExit: (cb: (sessionId: string, code: number) => void) => () => void
    }
  }
}

interface TerminalProps {
  sessionId: string
  onThinkingChange?: (isThinking: boolean) => void
  onContextChange?: (percent: number) => void
  onCostUpdate?: (cost: CostData) => void
  onAgentUpdate?: (agents: AgentInfo[]) => void
  onApprovalDetected?: (item: ApprovalItem) => void
  onDiffDetected?: (diff: DiffFile) => void
  onProgressUpdate?: (progress: ProgressData) => void
}

export default function TerminalComponent({
  sessionId,
  onThinkingChange, onContextChange, onCostUpdate,
  onAgentUpdate, onApprovalDetected, onDiffDetected, onProgressUpdate,
}: TerminalProps) {
  const termRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const thinkingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const agentsRef = useRef<AgentInfo[]>([])
  const costRef = useRef<CostData>({ totalCost: 0, inputTokens: 0, outputTokens: 0, cacheReads: 0, cacheWrites: 0, requestCount: 0 })
  const progressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const outputBufferRef = useRef('')

  const parseTerminalOutput = useCallback((data: string) => {
    // Append to buffer for multi-line patterns
    const buf = outputBufferRef.current + data
    outputBufferRef.current = buf.length > 4000 ? buf.slice(-2000) : buf

    // Strip ANSI codes for pattern matching
    const clean = data.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '')

    // === Thinking detection ===
    const hasSpinner = /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/.test(data)
    const hasPrompt = /[❯›>]\s*$/.test(data)
    const hasResponse = /●/.test(data)

    if (hasSpinner && !hasResponse && !hasPrompt) {
      onThinkingChange?.(true)
      if (thinkingTimeout.current) clearTimeout(thinkingTimeout.current)
      thinkingTimeout.current = setTimeout(() => onThinkingChange?.(false), 2000)
    }
    if (hasPrompt || hasResponse) {
      onThinkingChange?.(false)
      if (thinkingTimeout.current) clearTimeout(thinkingTimeout.current)
    }

    // === Context % detection ===
    const contextMatch = clean.match(/(\d+)(?:-\d+)?%\s*(?:of\s*|meines\s*|des\s*)?(?:context|kontext|token)/i)
    if (contextMatch) onContextChange?.(parseInt(contextMatch[1]))

    const tokenMatch = clean.match(/(\d+(?:\.\d+)?)[kK]\s*\/\s*(\d+(?:\.\d+)?)[kK]/i)
    if (tokenMatch) {
      const used = parseFloat(tokenMatch[1]), total = parseFloat(tokenMatch[2])
      if (total > 0) onContextChange?.(Math.round((used / total) * 100))
    }

    // === Cost tracking ===
    const costMatch = clean.match(/(?:cost|kosten)[:\s]*\$(\d+\.?\d*)/i)
      || clean.match(/\$(\d+\.?\d*)\s*(?:cost|total)/i)
    if (costMatch) {
      const cost = parseFloat(costMatch[1])
      if (cost > 0 && cost < 1000) {
        costRef.current = { ...costRef.current, totalCost: cost, requestCount: costRef.current.requestCount + 1 }
        onCostUpdate?.({ ...costRef.current })
      }
    }

    // Token counts
    const inputTok = clean.match(/input[:\s]*(\d+(?:\.\d+)?)\s*([kK])?\s*token/i)
    if (inputTok) costRef.current.inputTokens = Math.round(parseFloat(inputTok[1]) * (inputTok[2] ? 1000 : 1))
    const outputTok = clean.match(/output[:\s]*(\d+(?:\.\d+)?)\s*([kK])?\s*token/i)
    if (outputTok) costRef.current.outputTokens = Math.round(parseFloat(outputTok[1]) * (outputTok[2] ? 1000 : 1))
    const cacheTok = clean.match(/cache[:\s]*(\d+(?:\.\d+)?)\s*([kK])?\s*(?:read|hit)/i)
    if (cacheTok) costRef.current.cacheReads = Math.round(parseFloat(cacheTok[1]) * (cacheTok[2] ? 1000 : 1))

    // === Agent detection ===
    const agentStart = clean.match(/(?:launch|start|spawn)(?:ing|ed)?\s+(?:a\s+)?(?:new\s+)?agent[:\s]*["']?([^"'\n]{3,50})/i)
      || clean.match(/Agent\s+(?:tool\s+)?(?:started|launched)[:\s]*(.{3,50}?)(?:\s*$|\s*-)/i)
    if (agentStart) {
      const agent: AgentInfo = {
        id: `agent-${Date.now()}`, name: agentStart[1].trim(),
        status: 'running', startTime: Date.now(),
      }
      agentsRef.current = [...agentsRef.current, agent]
      onAgentUpdate?.([...agentsRef.current])
    }

    if (/agent\s+(?:completed|finished|done|returned)/i.test(clean)) {
      const running = agentsRef.current.filter(a => a.status === 'running')
      if (running.length > 0) {
        const last = running[running.length - 1]
        agentsRef.current = agentsRef.current.map(a => a.id === last.id ? { ...a, status: 'completed' as const } : a)
        onAgentUpdate?.([...agentsRef.current])
      }
    }

    // === Approval detection ===
    const approval = clean.match(/(?:Allow|Erlauben)\s+(\w+)[:\s]+(.+?)\s*\?/i)
      || clean.match(/(?:Do you want to|Möchtest du)\s+(allow|run|execute)\s+(.+?)\s*\?/i)
    if (approval) {
      onApprovalDetected?.({
        id: `approval-${Date.now()}`, tool: approval[1],
        description: approval[2].trim(), timestamp: Date.now(), status: 'pending',
      })
    }

    // === Diff detection ===
    const editMatch = clean.match(/(?:Edit|Write|Wrote|Modified|Updated|Created)\s+(?:file\s+)?[:\s]*([\/\\][\w\/\\.\-]+)/i)
    if (editMatch) {
      onDiffDetected?.({
        id: `diff-${Date.now()}`, filePath: editMatch[1],
        timestamp: Date.now(), hunks: [], status: 'pending',
      })
    }

    // === Progress detection ===
    const step = clean.match(/(?:step|schritt)\s+(\d+)\s+(?:of|von)\s+(\d+)/i)
    if (step) {
      onProgressUpdate?.({ label: `Step ${step[1]}/${step[2]}`, current: +step[1], total: +step[2], active: true })
      resetProgressTimeout()
    }
    const fileProg = clean.match(/(\d+)\s*(?:\/|of)\s*(\d+)\s*(?:files?|datei)/i)
    if (fileProg) {
      onProgressUpdate?.({ label: `${fileProg[1]}/${fileProg[2]} files`, current: +fileProg[1], total: +fileProg[2], active: true })
      resetProgressTimeout()
    }
    const processing = clean.match(/(?:processing|reading|writing|searching|compiling|building|installing)\s+(.{3,40})/i)
    if (processing) {
      onProgressUpdate?.({ label: processing[0].slice(0, 50), current: 0, total: 0, active: true })
      resetProgressTimeout()
    }
  }, [onThinkingChange, onContextChange, onCostUpdate, onAgentUpdate, onApprovalDetected, onDiffDetected, onProgressUpdate])

  function resetProgressTimeout() {
    if (progressTimeoutRef.current) clearTimeout(progressTimeoutRef.current)
    progressTimeoutRef.current = setTimeout(() => {
      onProgressUpdate?.({ label: '', current: 0, total: 0, active: false })
    }, 4000)
  }

  useEffect(() => {
    if (!termRef.current || !sessionId) return

    const term = new XTerm({
      theme: {
        background: '#0c0c12',
        foreground: '#c8c8d4',
        cursor: '#4a9eff',
        cursorAccent: '#0c0c12',
        selectionBackground: '#3a3a5a',
        black: '#0c0c12',
        red: '#ff4757',
        green: '#00d68f',
        yellow: '#ffc107',
        blue: '#4a9eff',
        magenta: '#a855f7',
        cyan: '#42d4f4',
        white: '#c8c8d4',
        brightBlack: '#555568',
        brightRed: '#ff6b7a',
        brightGreen: '#2ded9e',
        brightYellow: '#ffd43b',
        brightBlue: '#6db3ff',
        brightMagenta: '#c084fc',
        brightCyan: '#67e8f9',
        brightWhite: '#e0e0e8',
      },
      fontFamily: "'Cascadia Code', 'Fira Code', 'Consolas', monospace",
      fontSize: 13,
      lineHeight: 1.3,
      cursorBlink: true,
      scrollback: 10000,
    })

    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(termRef.current)
    requestAnimationFrame(() => {
      try { fit.fit() } catch {}
    })

    xtermRef.current = term
    fitRef.current = fit

    // Send keystrokes to PTY via session API
    term.onData((data) => {
      window.sessions.write(sessionId, data)
    })

    // Receive PTY output — scoped to this session
    const cleanupData = window.sessions.onData((sid, data) => {
      if (sid === sessionId) {
        term.write(data)
        parseTerminalOutput(data)
      }
    })

    const cleanupExit = window.sessions.onExit((sid, code) => {
      if (sid === sessionId) {
        term.write(`\r\n\x1b[31m[Process exited with code ${code}]\x1b[0m\r\n`)
        onThinkingChange?.(false)
      }
    })

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      try {
        fit.fit()
        if (xtermRef.current) {
          window.sessions.resize(sessionId, xtermRef.current.cols, xtermRef.current.rows)
        }
      } catch {}
    })
    resizeObserver.observe(termRef.current)

    return () => {
      resizeObserver.disconnect()
      cleanupData()
      cleanupExit()
      term.dispose()
    }
  }, [sessionId])

  return (
    <div
      ref={termRef}
      style={{
        flex: 1,
        padding: 4,
        background: '#0c0c12',
        position: 'relative',
        overflow: 'hidden',
      }}
    />
  )
}
