# KYLIDESCOPE

**The Ambient IDE. Wire your thinking.**

KYLIDESCOPE is a visual infrastructure console that treats AI models, machines, and processing modules like hardware in a rack. Instead of tabs, menus, and configuration files, you wire things together — like patching a modular synthesizer. Your Mac is a machine. Claude is a module. The cable between them is the API call. You see everything. You control everything. You switch modes in one click.

Every skill you find, every agent drop from GitHub, every new Mac you add, every API license you buy — they all become modules you can wire into your signal chain. The console gets stronger with every addition.

Built by [KYL Solutions](https://kyl.solutions) as the primary development console for split-node AI inference workflows.

---

## Current Status

> **Phase 3 — Processing Modules** (March 2026)

### Working

- [x] Tauri v2 desktop shell (macOS, 1440x900 default, auto-center)
- [x] Skeuomorphic rack UI — front panels with LEDs, back panels with I/O jacks
- [x] 4 machines (UI Host, Dev Node, Creative Node, Client Brain)
- [x] 6 models across 3 providers (Anthropic, OpenAI, local LM Studio)
- [x] 15 processing modules across 5 categories (Guards, Context, Skills, Agents, Memory)
- [x] Visual cable system with signal-type color coding + active wire animation
- [x] Wire-routed chat — SSE streaming through the full signal chain
- [x] Chain resolution — walks Machine → Processors → Model, composes system prompt + tools
- [x] 5 presets: CHAT / FAST / BUILD / MAINT / PLAN (one-click signal chain swap)
- [x] Real-time chain display (bottom bar shows full signal path + token budget)
- [x] AUTO-WIRE + CLEAR buttons
- [x] Agentic tool loop (read/write/exec/search/web_fetch) for Anthropic models
- [x] MCP Bridge module — connects all configured MCP servers
- [x] Real PTY terminal (xterm.js + node-pty via WebSocket)
- [x] Split-pane file browser + code viewer
- [x] API key management (Settings tab)
- [x] Health polling — real-time LED status for machines and models
- [x] Wire persistence to config.json (survives restarts)
- [x] HIT-C mobile relay (Android companion) — SSE streaming + session management

### Pending

- [ ] Cable drag preview with live Bezier (currently click-to-connect)
- [ ] 3D CSS flip animation between front/back views
- [ ] Processor wire persistence (save processor state to config.json)
- [ ] User-defined processors (JSON format for custom modules)
- [ ] WebSocket relay sync (desktop <-> mobile real-time)
- [ ] Keyboard shortcuts + undo/redo
- [ ] Skeuomorphic knobs, sliders, VU meters
- [ ] Knowledge graph module (LanceDB vectors + tree-sitter AST)
- [ ] Session memory persistence (currently in-memory)
- [ ] Multi-model parallel inference (fan-out wiring)
- [ ] Bundle size optimization (code-splitting)

---

## The Ambient Manifesto

> Every IDE forces you into its world. KYLIDESCOPE builds around yours.

The modern developer doesn't work in one tool. They work across machines, models, APIs, local inference servers, cloud endpoints, creative tools, and client contexts — simultaneously. VSCode is a text editor that grew features. KYLIDESCOPE is an infrastructure cockpit that happens to edit text.

**Principles:**

1. **See the signal path.** If a prompt goes from your machine to Claude Opus via the Anthropic API, you should see that cable. If you switch to local Qwen via LM Studio, you drag the wire.

2. **Hardware is real.** Your Mac Mini M4 Pro with 64GB RAM isn't an abstraction. It's a rack module with status LEDs, I/O ports, and a power state. Treat it like the instrument it is.

3. **Modes, not menus.** You work in modes: chat, fast coding, full build, maintenance, planning. Each mode is a wire preset — one click swaps the entire signal chain, tools, and system prompt. Like patch presets on a real rack.

4. **The terminal is sacred.** A real PTY, not a simulation. Your shell, your config, your muscle memory. Embedded, not bolted on.

5. **Modules are power.** Every new skill, tool, MCP server, or agent becomes a rackable module. Wire it in, wire it out. The console gets more powerful every time you add something.

---

## Architecture

### Signal Chain

The core concept: messages flow through a **signal chain** of processing modules between machines and models.

```
     MACHINE           PROCESSING MODULES              MODEL
  ┌───────────┐   ┌─────┐ ┌─────┐ ┌─────┐   ┌──────────────┐
  │ KYL UI    │──>│Guard│─>│Ctx  │─>│Skill│──>│ Claude Opus  │
  │ Host      │   │Rails│ │Ident│ │Read │   │ 4.6          │
  │           │   └─────┘ │Arch │ │Write│   │              │
  │ PROMPT OUT│           │Git  │ │Exec │   │ PROMPT IN    │
  └───────────┘           └─────┘ └─────┘   └──────────────┘

  Each module contributes to the system prompt and/or enables tools.
  No modules wired = bare model. Full chain = rich agentic context.
```

### Three-Column Layout

```
┌──────────────────────────────────────────────────────────────────────┐
│ KYLIDESCOPE  [FLIP TO BACK] [HIDE CABLES] [AUTO-WIRE] [CLEAR]      │
├────────────┬──────────────────────────────────────────┬─────────────┤
│            │                                          │             │
│  MACHINES  │     FRONT: Workspace (Chat/Term/Files)   │  MODEL RACK │
│            │     BACK:  Processing Modules (5 cols)    │             │
│  KYL UI    │                                          │  Opus 4.6   │
│  KYL Dev   │  ┌────────┬────────┬────────┬────────┐  │  Sonnet 4.6 │
│  KYL Creat │  │ GUARDS │CONTEXT │ SKILLS │ AGENTS │  │  GPT-4o     │
│  Client    │  │        │        │        │        │  │  Qwen3      │
│            │  │ Safety │Identity│ Read   │ Coder  │  │  Qwen-VL    │
│  OUTPUTS   │  │ Scope  │ Arch   │ Write  │Review  │  │  FLUX       │
│  PROMPT    │  │        │ Git    │ Shell  │ Chat   │  │             │
│  CODE      │  │        │CLAUDE  │ MCP    │        │  │  IN PORTS   │
│  GIT       │  │        │Project │        │        │  │  PROMPT     │
│            │  └────────┴────────┴────────┴────────┘  │  TOOLS      │
│            │                                          │  CONTEXT    │
│            │  ══════════ CABLES ════════════          │             │
├────────────┴──────────────────────────────────────────┴─────────────┤
│ PRESET [CHAT] [FAST] [BUILD] [MAINT] [PLAN] │ Chain: UI→...→Opus  │
├─────────────────────────────────────────────────────────────────────┤
│ Ready — add modules and run                                         │
└─────────────────────────────────────────────────────────────────────┘
```

### KYL Inference Infrastructure

KYLIDESCOPE implements a **Split-Node Inference** pattern where control and compute are separated across physical machines connected via Tailscale mesh:

| Machine | Role | Hardware | Purpose |
|---------|------|----------|---------|
| KYL UI Host | Orchestrator | Mac Mini M4 Pro 32GB | Runs KYLIDESCOPE, Obsidian vault, project management |
| KYL Dev Node | Compute | Mac Mini M4 Pro 64GB | LM Studio (local inference), Aider, heavy code execution |
| KYL Creative Node | Creative | Mac Mini M4 Pro 64GB | FastAPI, LoRA registry, FLUX image generation |

### Provider Registry

| Model | Provider | Endpoint | Cost Tier |
|-------|----------|----------|-----------|
| Claude Opus 4.6 | Anthropic SDK | `api.anthropic.com` | $$$$ |
| Claude Sonnet 4.6 | Anthropic SDK | `api.anthropic.com` | $$ |
| GPT-4o | OpenAI-compat | `api.openai.com/v1` | $$ |
| Qwen3-Coder:32B | OpenAI-compat | `mini1:1234/v1` (LM Studio) | FREE |
| Qwen2.5-VL:32B | OpenAI-compat | `mini2:8000` (FastAPI) | FREE |
| FLUX.1 Schnell | OpenAI-compat | `mini2:8000` (MFLUX) | FREE |

---

## Processing Modules

The center column of the back view. 15 built-in modules across 5 categories, each contributing to the signal chain:

### Guards (red)
| Module | Tokens | What it does |
|--------|--------|-------------|
| Safety Rails | ~80t | Prevents destructive operations without confirmation |
| Scope Lock | ~70t | Restricts model to current project directory |

### Context (green)
| Module | Tokens | What it does |
|--------|--------|-------------|
| Identity | ~120t | Core KYLIDESCOPE identity, rules, response format |
| Architecture Map | ~400t | Auto-generated monorepo structure (live from filesystem) |
| Git Status | ~200t | Branch, changes, recent commits (live from git) |
| CLAUDE.md | ~300t | Project instructions from CLAUDE.md |
| Project Index | ~150t | List of all kyl-solutions projects |

### Skills (yellow)
| Module | Tokens | What it does |
|--------|--------|-------------|
| Read Tools | ~80t | `read_file`, `list_directory`, `grep_files`, `web_fetch` |
| Write Tools | ~100t | `write_file`, `edit_file` |
| Shell Execute | ~60t | `run_command` (git, npm, tests, etc.) |
| MCP Bridge | ~200t | Connects ALL configured MCP servers + their tools |

### Agents (mint)
| Module | Tokens | What it does |
|--------|--------|-------------|
| Coder Agent | ~150t | Full coding agent persona — reads, writes, executes, tests |
| Reviewer Agent | ~80t | Read-only code review persona |
| Chat Mode | ~30t | Pure conversation — no tools, no file access |

### Memory (emerald)
| Module | Tokens | What it does |
|--------|--------|-------------|
| Session Memory | ~250t | Recent conversation summaries injected into context |

### How Modules Compose

When you select a preset or wire modules manually:
1. **Enabled** modules contribute their `promptFragment` to the system prompt (ordered by weight)
2. **Skills** modules add their tools to the available tool list
3. **Agent** modules define the persona and whether the agentic loop runs
4. The **chain resolver** walks the wire graph to compose the final payload

Dynamic modules (Architecture Map, Git Status, CLAUDE.md, etc.) resolve their content at request time — they're always fresh.

---

## Presets

One-click signal chain configurations. Each preset enables a specific set of processors, disables the rest, and auto-wires the chain.

| Preset | Modules | ~Tokens | Use Case |
|--------|---------|---------|----------|
| **CHAT** | Identity + Chat Mode | ~150t | Quick conversation, no tools or file access |
| **FAST** | Safety + Identity + Read/Write/Shell + Coder | ~590t | Fast coding with minimal context overhead |
| **BUILD** | All guards + all context + all tools + MCP + Coder + Memory | ~1810t | Full agentic coding with maximum context |
| **MAINT** | Safety + Identity + Git + Arch + Read/Shell + Reviewer | ~890t | Code review, maintenance, git operations |
| **PLAN** | Safety + Identity + all context + Read + Memory + Reviewer | ~1360t | Architecture planning, read-only deep context |

Presets appear in the bottom bar of the back view. Click to apply — the signal chain rewires instantly.

---

## HIT-C Mobile Relay

KYLIDESCOPE ships with relay endpoints for **Head-in-the-Claude (HIT-C)**, an Android companion app that connects to your desktop console over the network.

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/relay/sessions` | GET/POST | List/create chat sessions |
| `/api/relay/chat` | POST | SSE streaming chat (same chain resolution) |
| `/api/relay/abort` | POST | Cancel running inference |
| `/api/relay/health` | GET | Server + model health |
| `/api/relay/projects` | GET | List available projects |
| `/api/relay/project-context` | POST | Load project context into session |

SSE format uses named events (`session`, `chunk`, `done`, `error`) matching HIT-C's `RelayEvent` parser. Supports multimodal messages (text + images).

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Desktop Shell | **Tauri v2** (Rust + WebView, ~3MB binary) |
| Client | React 19, Vite 6, TypeScript, Tailwind CSS, Zustand 5 |
| Terminal | xterm.js 6 + @xterm/addon-fit |
| Server | Express 4, TypeScript, tsx (watch mode) |
| PTY | node-pty (WebSocket transport) |
| AI Providers | @anthropic-ai/sdk, OpenAI-compatible (LM Studio, Ollama, OpenAI) |
| MCP | @modelcontextprotocol/sdk |
| Styling | Custom rack-texture CSS, skeuomorphic green-on-black design |

---

## Quick Start

### Prerequisites

- Node.js 20+ (tested on v24)
- npm 10+
- Rust toolchain (for Tauri builds)
- (Optional) LM Studio for local inference
- (Optional) Anthropic API key for Claude models

### Install

```bash
cd kylidescope
npm install
```

### Configure

```bash
cp packages/server/.env.example packages/server/.env
```

Edit `.env` with your API keys:

```env
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
LM_STUDIO_URL=http://localhost:1234/v1
CREATIVE_NODE_URL=http://mini2.kyl-solutions.ts.net:8000
```

Or configure later from the **Settings** tab in the UI.

### Run

```bash
# Tauri desktop (recommended)
npm run tauri

# Browser dev mode (both servers)
npm run dev

# Individual servers
npm run dev:client    # Vite on :5173
npm run dev:server    # Express on :3001
```

### Build

```bash
# Tauri production binary
npm run tauri:build

# Web-only build
npm run build
```

---

## Project Structure

```
kylidescope/
├── packages/
│   ├── client/                          # React frontend (54 files)
│   │   ├── src/
│   │   │   ├── App.tsx                  # Root layout — 3-column + toolbar + status
│   │   │   ├── components/
│   │   │   │   ├── cables/              # InfraCableCanvas, Cable, InfraJack, Jack
│   │   │   │   ├── layout/             # Toolbar, StatusBar, ChainDisplay
│   │   │   │   ├── panels/             # Workspace, MachinesPanel, FileTree, XTerminal
│   │   │   │   ├── rack/               # ModelRack, ProcessorRack, RackModule, RackRail
│   │   │   │   └── ui/                 # LED
│   │   │   ├── store/
│   │   │   │   ├── infrastructure.ts   # Main store: machines, models, processors, wires
│   │   │   │   ├── agent.ts            # Chat + wire-routed streaming
│   │   │   │   ├── pipeline.ts         # Pipeline execution
│   │   │   │   └── ui.ts              # Panel state
│   │   │   ├── lib/
│   │   │   │   ├── api.ts             # HTTP + SSE client
│   │   │   │   ├── machines.ts        # Machine definitions
│   │   │   │   ├── models.ts          # Model definitions
│   │   │   │   ├── processors.ts      # Processing module definitions (client-side)
│   │   │   │   └── presets.ts         # Wire preset definitions
│   │   │   ├── hooks/                  # useWireSync, useHealthPoll, usePipelineSync
│   │   │   ├── types/                  # machine.ts, processor.ts, rack.ts, agent.ts
│   │   │   └── styles/                # rack-textures.css
│   │   └── src-tauri/                  # Tauri v2 Rust shell
│   │       ├── tauri.conf.json         # Window config, CSP, bundle settings
│   │       └── src/main.rs             # Tauri entry
│   │
│   └── server/                          # Express backend (31 files)
│       └── src/
│           ├── providers/
│           │   ├── anthropic.ts        # Anthropic SDK wrapper (streaming + tools)
│           │   ├── openai-compat.ts    # OpenAI/LM Studio/Ollama wrapper
│           │   ├── registry.ts         # Model → provider mapping
│           │   └── types.ts            # Shared provider types
│           ├── engine/
│           │   ├── wire-router.ts      # Wire graph walker (resolves model from chain)
│           │   ├── chain-resolver.ts   # Full chain resolution + payload composition
│           │   ├── processor-definitions.ts  # 15 built-in processor definitions
│           │   ├── tool-definitions.ts # 7 built-in tools + MCP bridge
│           │   ├── tool-executor.ts    # Tool execution sandbox
│           │   ├── system-prompt.ts    # Legacy monolithic system prompt
│           │   ├── session-summary.ts  # Conversation summarization
│           │   └── pipeline.ts         # Pipeline node execution
│           ├── routes/
│           │   ├── chat.ts             # SSE streaming chat (chain-aware)
│           │   ├── config.ts           # CRUD: wires, machines, models, keys, presets
│           │   ├── health.ts           # Model + machine health polling
│           │   ├── relay.ts            # HIT-C mobile relay (sessions, chat, abort)
│           │   ├── fs.ts              # File tree + read
│           │   ├── mcp.ts            # MCP server management
│           │   ├── agent.ts           # Agent message + log endpoints
│           │   └── infer.ts           # Direct pipeline inference
│           ├── relay/
│           │   ├── session-store.ts   # In-memory session store + JSON backup
│           │   └── auth.ts            # Bearer token auth for relay
│           ├── mcp/
│           │   └── client-manager.ts  # MCP server lifecycle management
│           ├── terminal.ts            # PTY WebSocket handler
│           ├── config.ts              # Env vars + persisted config.json
│           └── index.ts               # Express app bootstrap
│
├── package.json                        # Workspace root (npm workspaces)
└── README.md
```

---

## API Reference

### Chat
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/chat` | Wire-routed SSE streaming chat. Accepts `processorIds` + `modelIds` for chain resolution. Falls back to legacy direct routing. |

### Config
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/config` | Current config (wires, machines, models, key status) |
| POST | `/api/config/wires` | Persist wire state |
| POST | `/api/config/models` | Add custom model |
| POST | `/api/config/machines` | Add custom machine |
| POST | `/api/config/keys` | Update API keys |
| GET | `/api/config/presets` | List wire presets |
| POST | `/api/config/presets` | Save preset |
| POST | `/api/config/presets/:id/load` | Load preset |
| DELETE | `/api/config/presets/:id` | Delete preset |

### File System
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/fs/tree` | Recursive directory tree |
| GET | `/api/fs/read` | Read file contents |

### Health
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health/models` | Model endpoint health |
| GET | `/api/health/machines` | Machine connectivity |

### Terminal
| Protocol | Path | Description |
|----------|------|-------------|
| WebSocket | `/ws/terminal` | PTY session (JSON: input, output, resize) |

### Relay (HIT-C Mobile)
| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/api/relay/sessions` | List/create sessions |
| POST | `/api/relay/chat` | SSE streaming chat |
| POST | `/api/relay/abort` | Cancel inference |
| GET | `/api/relay/health` | Server health |
| GET | `/api/relay/projects` | Available projects |
| POST | `/api/relay/project-context` | Load project context |

---

## Vision

KYLIDESCOPE isn't a code editor. It's an **infrastructure console** for the age of AI-native development.

**The metaphor is the rack.** Hardware racks have been the backbone of studios, datacenters, and broadcast facilities for decades. You add gear. You patch cables. You set up presets for different workflows. The gear doesn't care about your IDE preferences — it just processes signal.

**The signal chain is everything.** A prompt leaves your machine, passes through processing modules that add context, tools, safety rails, and agent behavior, then reaches the model. The model's response flows back through the same chain. You see every link. You control every link.

**Growth is additive.** Every new Mac Mini you add to your Tailscale mesh is a new machine module. Every API key you buy unlocks a new model. Every MCP server you discover is a new skill module. Every open-source agent you fork can be wrapped as a processor. The console accumulates capability over time — it never resets, never starts from scratch.

**The goal:** A single screen where you can see your entire AI infrastructure, switch between workflows in one click, and never wonder "which model am I talking to?" or "what tools does it have?" ever again.

---

## License

Proprietary. Copyright 2026 KYL Solutions.

---

*KYLIDESCOPE — See the signal. Wire the thinking. Ship the work.*
