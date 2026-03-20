import React, { useEffect, useRef, useCallback } from 'react'
import { Terminal as XTerm } from 'xterm'
import { FitAddon } from 'xterm-addon-fit'
import 'xterm/css/xterm.css'

declare global {
  interface Window {
    terminal: {
      start: (cwd: string) => Promise<boolean>
      write: (data: string) => Promise<boolean>
      resize: (cols: number, rows: number) => Promise<void>
      stop: () => Promise<boolean>
      isRunning: () => Promise<boolean>
      onData: (cb: (data: string) => void) => void
      onExit: (cb: (code: number) => void) => void
      removeAllListeners: () => void
    }
  }
}

interface TerminalProps {
  isRunning: boolean
  onThinkingChange?: (isThinking: boolean) => void
  onContextChange?: (percent: number) => void
}

export default function TerminalComponent({ isRunning, onThinkingChange, onContextChange }: TerminalProps) {
  const termRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<XTerm | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const thinkingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const parseTerminalOutput = useCallback((data: string) => {
    // Detect thinking: spinner chars that Claude Code uses
    const hasSpinner = /[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]/.test(data)

    // Detect done: prompt char (❯ or >) at end, or a bullet point (●) starting a response
    const hasPrompt = /[❯›>]\s*$/.test(data)
    const hasResponse = /●/.test(data)

    if (hasSpinner && !hasResponse && !hasPrompt) {
      onThinkingChange?.(true)
      // Auto-clear thinking after 2s if no new spinner arrives
      if (thinkingTimeout.current) clearTimeout(thinkingTimeout.current)
      thinkingTimeout.current = setTimeout(() => onThinkingChange?.(false), 2000)
    }

    if (hasPrompt || hasResponse) {
      onThinkingChange?.(false)
      if (thinkingTimeout.current) clearTimeout(thinkingTimeout.current)
    }

    // Parse context/token usage from Claude Code output
    // Matches: "3-5%", "45%", "3%" near context/Kontext/Token
    const contextMatch = data.match(/(\d+)(?:-\d+)?%\s*(?:of\s*|meines\s*|des\s*)?(?:context|kontext|token)/i)
    if (contextMatch) {
      onContextChange?.(parseInt(contextMatch[1]))
    }

    // Also match "X% context" or standalone percentages near token keywords
    const tokenMatch = data.match(/(\d+(?:\.\d+)?)[kK]\s*\/\s*(\d+(?:\.\d+)?)[kK]/i)
    if (tokenMatch) {
      const used = parseFloat(tokenMatch[1])
      const total = parseFloat(tokenMatch[2])
      if (total > 0) {
        onContextChange?.(Math.round((used / total) * 100))
      }
    }

    // Match Claude's status bar format: "XX% of context used"
    const statusMatch = data.match(/(\d+)%/g)
    if (statusMatch && /context|kontext|token/i.test(data)) {
      const pct = parseInt(statusMatch[0])
      if (pct > 0 && pct <= 100) {
        onContextChange?.(pct)
      }
    }
  }, [onThinkingChange, onContextChange])

  useEffect(() => {
    if (!termRef.current) return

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
    // Delay fit to ensure container has dimensions
    requestAnimationFrame(() => {
      try { fit.fit() } catch {}
    })

    xtermRef.current = term
    fitRef.current = fit

    // Send keystrokes to PTY
    term.onData((data) => {
      window.terminal?.write(data)
    })

    // Receive PTY output
    window.terminal?.onData((data) => {
      term.write(data)
      parseTerminalOutput(data)
    })

    window.terminal?.onExit((code) => {
      term.write(`\r\n\x1b[31m[Process exited with code ${code}]\x1b[0m\r\n`)
      onThinkingChange?.(false)
    })

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      fit.fit()
      if (xtermRef.current) {
        window.terminal?.resize(xtermRef.current.cols, xtermRef.current.rows)
      }
    })
    resizeObserver.observe(termRef.current)

    return () => {
      resizeObserver.disconnect()
      window.terminal?.removeAllListeners()
      term.dispose()
    }
  }, [])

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
