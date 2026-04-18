# Claude Console

**An Electron GUI that wraps the Claude Code CLI — turns the terminal into a workspace with a file tree, session tabs, approval queue, diff viewer, and agent monitor.**

![Status](https://img.shields.io/badge/status-Phase_1_prototype-yellow)
![Stack](https://img.shields.io/badge/stack-Electron_%2B_React_19-61DAFB)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

---

## About

Claude Code is a powerful CLI, but running it in a plain terminal leaves a lot of signal on the table: you can't see which files are open, you have to manually type approvals, and there's no visual indication of cost, context use, or running sub-agents. Claude Console spawns Claude Code as a real PTY (via `node-pty`) inside an `xterm.js` terminal, parses its output in real time, and lifts the signal into a GUI around it.

**Status: Phase 1 is functional. Phase 2 is on hold** — the learnings from this prototype are feeding into [CodeBrain](https://github.com/Tschonsen), a different approach to extending Claude Code via MCP. This repo is kept public as portfolio evidence and a reference implementation, not as an actively maintained product.

---

## What it does

### Terminal — real, not simulated
Claude Code runs as a PTY child process with `xterm.js` on top. Arrow keys, backspace, ANSI colors, line wrapping, interrupt signals — all real. Not a "send a command, show the output" shell.

### Multiple session tabs
Spawn several Claude Code instances side by side, each with its own working directory. Switch with a tab click.

### Output parsing → GUI actions
The PTY output is scanned for patterns:
- **Approval prompts** (`(y/n)`) → pushed into the **Approval Queue** panel as actionable buttons
- **Proposed file changes** → rendered in the **Diff Viewer** panel
- **Sub-agent spawns** → tracked in the **Agent Monitor** panel with status + duration
- **Cost and context updates** → live-displayed in the top bar
- **Progress indicators** → rendered as a progress bar

### Mode selector
Preset prompt-prefixes for common intents: Chat, Plan, Code, Refactor, Audit, Fix, Explain, Test. Switching the mode injects the right setup string automatically.

### Notes & Queue
Side panel to draft messages before sending. Useful for long multi-step prompts.

### File tree + Memory viewer
Left panel shows the project structure. Right panel surfaces the Claude memory files as the session evolves.

---

## Screenshots

### Welcome screen — file tree, working directory picker, notes & memory panels
![Welcome](docs/screenshots/welcome.png)

### Running session — live Claude Code PTY, mode selector, approval bar, bottom panels
![Running](docs/screenshots/running.png)

---

## Stack

| Layer | Technology |
|---|---|
| Shell | Electron 41 |
| Renderer | React 19 + TypeScript + Vite |
| Terminal | `node-pty` (native) + `xterm.js` |
| IPC | Electron contextBridge (preload) |
| Build | `electron-builder` (not yet producing installers) |

Roughly **2,300 lines** of TypeScript / TSX across a dozen components.

---

## Getting Started

### Prerequisites
- **Node.js 20+** and **npm**
- **Claude Code CLI** installed and on PATH (the thing this wraps — install from [claude.ai/code](https://claude.ai/code))
- **Windows build tools for `node-pty`** — on Windows, `npm install` should handle this via `node-gyp`; if it fails, install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (C++ workload)

### Run in dev mode

```bash
git clone https://github.com/Tschonsen/claude-console.git
cd claude-console
npm install
npm run dev
```

The Vite dev server starts on `http://localhost:5173`, Electron waits for it, then opens the app window.

### Build

```bash
npm run build
```

Compiles the renderer (Vite) and the main process (tsc). Electron-builder bundling is wired but **installers are not currently shipped** — the app is for running from source during this prototype phase.

---

## Architecture

```
┌────────────────────────────────────────────────────────────┐
│  Electron main process (src/main/)                         │
│  • Spawns node-pty child → Claude Code CLI                 │
│  • Relays PTY stdout to renderer via IPC                   │
│  • Forwards keystrokes from renderer to PTY stdin          │
└───────────────────────┬────────────────────────────────────┘
                        │ IPC (contextBridge)
                        ▼
┌────────────────────────────────────────────────────────────┐
│  Renderer process (src/renderer/) — React + xterm.js       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Terminal (xterm.js)                                  │  │
│  │  • Output stream parsed for:                          │  │
│  │    approval prompts, diff blocks, agent activity,     │  │
│  │    cost updates, context percentages                  │  │
│  └─────────────────────────┬────────────────────────────┘  │
│                            │                               │
│              ┌─────────────┴─────────────┐                 │
│              ▼                           ▼                 │
│     ┌─────────────────┐        ┌─────────────────┐         │
│     │  Approval Queue │        │  Diff Viewer    │         │
│     │  Agent Monitor  │        │  Mode Selector  │         │
│     │  Cost Tracker   │        │  File Tree      │         │
│     │  Context Meter  │        │  Notes Panel    │         │
│     │  Progress Bar   │        │  Memory Viewer  │         │
│     └─────────────────┘        └─────────────────┘         │
└────────────────────────────────────────────────────────────┘
```

---

## Roadmap & Status

### Phase 1 — **complete** (March 2026)
- PTY terminal via `node-pty` + `xterm.js`
- Multi-session tabs
- File tree, Notes, Memory viewer, Context meter, Mode selector
- Output parsing infrastructure

### Phase 2 — **on hold**
Components drafted (`ApprovalQueue`, `AgentMonitor`, `CostTracker`, `DiffViewer`, `ProgressBar`) but output-parsing integration is partial. Further work pending while [CodeBrain](https://github.com/Tschonsen) is built — CodeBrain explores the same problem (extending Claude Code) from a different angle (local LLM as MCP sub-agent, not a GUI wrapper).

### Why the pause
Prototyping Claude Console revealed that a lot of the friction it tries to solve is better solved at the protocol level (MCP) than at the terminal-parsing level. Parsing terminal output for approval prompts is clever but brittle — MCP gives you structured tool-calls instead. CodeBrain is the result of that learning.

If MCP matures in directions that make a GUI wrapper valuable again, Phase 2 resumes.

---

## Project Structure

```
ClaudeConsole/
├── src/
│   ├── main/                       # Electron main process
│   │   ├── main.ts                 # Window + PTY orchestration
│   │   └── preload.ts              # contextBridge API
│   └── renderer/                   # React UI
│       ├── App.tsx                 # Layout + state
│       ├── main.tsx                # Entry
│       └── components/
│           ├── Terminal.tsx        # xterm + output parsing
│           ├── FileTree.tsx
│           ├── NotesPanel.tsx
│           ├── MemoryViewer.tsx
│           ├── ContextMeter.tsx
│           ├── ModeSelector.tsx
│           ├── CostTracker.tsx
│           ├── ProgressBar.tsx
│           ├── AgentMonitor.tsx
│           ├── ApprovalQueue.tsx
│           └── DiffViewer.tsx
├── package.json
├── tsconfig.json
├── tsconfig.main.json
├── vite.config.ts
└── LICENSE
```

---

## License

MIT — see [`LICENSE`](LICENSE).
