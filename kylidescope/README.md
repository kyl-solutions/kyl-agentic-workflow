# KYLIDESCOPE

**The Ambient IDE. Wire your thinking.**

KYLIDESCOPE is a visual infrastructure IDE that treats AI models and machines like hardware in a rack. Instead of tabs, menus, and configuration files, you wire things together — like patching a modular synthesizer. Your Mac is a machine. Claude is a module. The cable between them is the API call. You see everything. You control everything. You switch modes in one click.

Built by [KYL Solutions](https://kyl.solutions) as the primary development environment for split-node AI inference workflows.

---

## The Ambient Manifesto

> Every IDE forces you into its world. KYLIDESCOPE builds around yours.

The modern developer doesn't work in one tool. They work across machines, models, APIs, local inference servers, cloud endpoints, creative tools, and client contexts — simultaneously. VSCode is a text editor that grew features. KYLIDESCOPE is an infrastructure cockpit that happens to edit text.

**Principles:**

1. **See the signal path.** If a prompt goes from your machine to Claude Opus via the Anthropic API, you should see that cable. If you switch to local Qwen via LM Studio, you drag the wire.

2. **Hardware is real.** Your Mac Mini M4 Pro with 64GB RAM isn't an abstraction. It's a rack module with status LEDs, I/O ports, and a power state. Treat it like the instrument it is.

3. **Modes, not menus.** You work in modes: client work, dev work, creative work. Each mode is a wire preset — one click swaps the entire signal chain. Like patch presets on a real rack.

4. **The terminal is sacred.** A real PTY, not a simulation. Your shell, your config, your muscle memory. Embedded, not bolted on.

5. **Files are context.** A split-pane file browser with your project tree and your dev environment side by side. Every path is one click from your clipboard, ready for prompting.

---

## Architecture

### KYL Inference Architecture

KYLIDESCOPE implements a **Split-Node Inference** pattern where control and compute are separated across physical machines connected via a Tailscale mesh network:

```
                    ┌─────────────────────────────────┐
                    │        KYLIDESCOPE UI            │
                    │   (React + Vite + Tailwind)      │
                    │                                   │
                    │  ┌─────────┐  ┌──────────────┐   │
                    │  │ MACHINES│  │  MODEL RACK   │   │
                    │  │  PANEL  │  │               │   │
                    │  │         │  │ Claude Opus   │   │
                    │  │ KYL Dev │──│ Qwen3 Coder   │   │
                    │  │ KYL Cre │  │ GPT-4o        │   │
                    │  │ Client  │  │ FLUX (img)    │   │
                    │  └─────────┘  └──────────────┘   │
                    │       │              │            │
                    │       └──── WIRES ───┘            │
                    │         (visual cables)           │
                    └──────────────┬────────────────────┘
                                   │
                          ┌────────▼────────┐
                          │  Express Server  │
                          │   Wire Router    │
                          │   Provider Reg.  │
                          └────────┬────────┘
                                   │
                    ┌──────────────┼──────────────┐
                    │              │              │
              ┌─────▼─────┐ ┌─────▼─────┐ ┌─────▼─────┐
              │ Anthropic  │ │ LM Studio │ │  OpenAI   │
              │   API      │ │  (local)  │ │   API     │
              │            │ │           │ │           │
              │ Opus, Son. │ │ Qwen, Ll. │ │ GPT-4o   │
              └────────────┘ └───────────┘ └───────────┘
```

### Physical Infrastructure

| Machine | Role | Hardware | Purpose |
|---------|------|----------|---------|
| KYL UI Host | UI Host | Mac Mini M4 Pro · 32 GB | Runs KYLIDESCOPE UI, Obsidian vault, project management |
| KYL Dev Node | Dev | Mac Mini M4 Pro · 64 GB | LM Studio (local inference), Aider, code execution |
| KYL Creative Node | Creative | Mac Mini M4 Pro · 64 GB | FastAPI services, LoRA registry, image generation |

Machines communicate over **Tailscale** (WireGuard mesh VPN). Each machine appears as a rack module in the UI with real-time status LEDs.

### Wire Routing

Wires are the core abstraction. A wire connects a machine's output port to a model's input port:

```
KYL Dev:output:PROMPT  ──────►  qwen3-coder:input:PROMPT
```

When you send a chat message from KYL Dev, the wire router:
1. Finds wires originating from KYL Dev
2. Resolves the target model (Qwen3 Coder)
3. Looks up the provider in the registry (LM Studio at `localhost:1234`)
4. Streams the response back via SSE

### Provider Registry

Models are mapped to inference providers:

| Model | Provider | Endpoint |
|-------|----------|----------|
| Claude Opus 4.6 | Anthropic SDK | `api.anthropic.com` |
| Claude Sonnet 4.6 | Anthropic SDK | `api.anthropic.com` |
| Qwen3 Coder | OpenAI-compat | `localhost:1234/v1` (LM Studio) |
| GPT-4o | OpenAI-compat | `api.openai.com/v1` |

New models and providers can be added from the UI — no config files, no restarts.

---

## Features

### Skeuomorphic Rack UI
- Front panels with status LEDs, module names, and controls
- Back panels with I/O jacks and visual cable routing
- Flip between front and back views
- Animated cable glow during active inference

### Wire-Routed Chat
- Chat messages route through visual wires to the connected model
- SSE streaming — tokens appear one-by-one
- Cable lights up during inference, returns to idle after
- Error state on cable if provider fails

### Real PTY Terminal
- Full terminal emulator (xterm.js + node-pty)
- Your actual shell (zsh/bash) with 256-color support
- Proper resize handling, cursor styles, clipboard
- Embedded in the workspace — no window switching

### Split-Pane File Browser
- **PROJECT** tree: your current workspace files
- **DEV ENV** tree: your development environment (`~/Developer/kyl-solutions`)
- Collapsible panes — expand what you need
- One-click path copy (`@` button) for prompting workflows
- Read-only code viewer with line numbers

### Wire Presets
- Save current wire configuration as a named preset
- One-click load to swap entire wire topology
- Presets: "Client Work" (Odd Number → Claude), "Dev Work" (KYL Dev → Qwen), "Creative" (Creative Node → FLUX)
- Persisted to disk — survives restarts

### Dynamic Infrastructure
- Add machines and models from the UI
- Health polling — real-time status LEDs
- API key management in Settings
- All config persisted to `config.json`

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Client | React 19, Vite 6, TypeScript, Tailwind CSS, Zustand |
| Terminal | xterm.js, @xterm/addon-fit |
| Server | Express, TypeScript, tsx (watch mode) |
| PTY | node-pty (WebSocket transport) |
| AI Providers | @anthropic-ai/sdk, OpenAI-compatible (LM Studio, Ollama, OpenAI) |
| Styling | Custom rack-texture CSS, skeuomorphic design system |

---

## Quick Start

### Prerequisites

- Node.js 20+ (tested on v24)
- npm 10+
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
```

Or configure later from the Settings tab in the UI.

### Run

```bash
# Terminal 1: Start server
cd packages/server && npm run dev

# Terminal 2: Start client
cd packages/client && npm run dev
```

Open **http://localhost:5173**

### Build

```bash
cd packages/client && npm run build
```

Production assets output to `packages/client/dist/`.

---

## Project Structure

```
kylidescope/
├── packages/
│   ├── client/                    # React frontend
│   │   └── src/
│   │       ├── components/
│   │       │   ├── panels/        # Workspace, MachinesPanel, AddModals
│   │       │   ├── rack/          # ModelRack, RackModule, RackUnit
│   │       │   ├── cables/        # InfraCableCanvas, Cable, InfraJack
│   │       │   └── layout/        # Toolbar, StatusBar
│   │       ├── store/             # Zustand stores (infrastructure, agent, pipeline, ui)
│   │       ├── lib/               # API client, machine/model definitions
│   │       ├── hooks/             # useWireSync, useHealthPoll
│   │       ├── types/             # TypeScript interfaces
│   │       └── styles/            # rack-textures.css
│   │
│   └── server/                    # Express backend
│       └── src/
│           ├── providers/         # Anthropic, OpenAI-compat, registry
│           ├── engine/            # Wire router
│           ├── routes/            # chat, config, health, fs, infer, agent
│           ├── terminal.ts        # PTY WebSocket handler
│           └── config.ts          # Env + persisted config
│
├── package.json                   # Workspace root
└── README.md
```

---

## Wire Presets — Workflow Examples

| Preset | Wires | Use Case |
|--------|-------|----------|
| **Client Work** | Odd Number → Claude Opus | Client strategy, proposals, sales demos |
| **Dev Work** | KYL Dev → Qwen3 Coder | Code generation, debugging, local inference |
| **Creative** | Creative Node → FLUX | Image generation, LoRA experiments |
| **Full Stack** | KYL Dev → Claude Sonnet, Creative → FLUX | Parallel dev + creative |

---

## API Reference

### Chat
- `POST /api/chat` — Wire-routed SSE streaming chat

### Config
- `GET /api/config` — Current config (non-secret)
- `POST /api/config/wires` — Persist wire state
- `POST /api/config/models` — Add custom model
- `POST /api/config/machines` — Add custom machine
- `POST /api/config/keys` — Update API keys

### Wire Presets
- `GET /api/config/presets` — List presets
- `POST /api/config/presets` — Save current wires as preset
- `POST /api/config/presets/:id/load` — Load preset
- `DELETE /api/config/presets/:id` — Delete preset

### File System
- `GET /api/fs/tree?root=&depth=` — Recursive directory tree
- `GET /api/fs/read?path=` — Read file contents
- `GET /api/fs/list?path=` — Flat directory listing

### Health
- `GET /api/health/models` — Model endpoint health
- `GET /api/health/machines` — Machine connectivity

### Terminal
- `ws://localhost:3001/ws/terminal` — PTY WebSocket (JSON messages: input, output, resize)

---

## License

Proprietary. Copyright 2026 KYL Solutions.

---

*KYLIDESCOPE — See the signal. Wire the thinking. Ship the work.*
