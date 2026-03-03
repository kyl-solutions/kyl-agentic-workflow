# HIT-C → KYLIDESCOPE Mobile Relay Integration

## Session Brief

You are picking up a planned integration between two KYL projects. Read this entire brief before writing any code.

---

## The Concept

**HIT-C** (Head In The Claude) is a native Android app at `/Users/kylsolutions/Developer/kyl-solutions/head-in-the-claude`. It currently has two modes:
1. **Relay mode** — spawns `claude --print` on the Mac via a Hono relay server (port 3847)
2. **Direct API mode** — hits Anthropic directly from the phone

The problem with both: **no session context**. Direct API has zero context. Relay mode spawns a fresh CLI process per message.

**KYLIDESCOPE** is the ambient IDE at `/Users/kylsolutions/KYL Agentic WorkFlow/kylidescope/`. It has a full wire-routing system where machines connect to models via cables, and chat messages route through those wires to the correct provider (Anthropic, OpenAI, local LLMs).

**The integration:** Replace HIT-C's relay server with KYLIDESCOPE's Express server as the relay target. The phone becomes a chat window into the *existing* KYLIDESCOPE session — same wires, same context, same models. Messages sent from the phone appear on desktop and vice versa.

---

## What the Phone IS

A **chat window** into the existing KYLIDESCOPE session. Think of it as a remote terminal into the wired infrastructure that's already configured on the desktop.

### Mobile needs:
- **Chat through existing wires** — send messages that route through whatever machine→model wiring is active
- **File browsing** — navigate project files via the existing `/api/fs/tree` and `/api/fs/read` endpoints
- **@ path copy** — copy file paths in `@/path/to/file` format for use in prompts
- **Screenshot attachment** — attach phone screenshots/photos to chat messages
- **Session continuity** — see the same conversation history as the desktop

## What the Phone is NOT

A second control surface. **No rack flipping, no wire config, no machine management, no model management.** If you need to change wiring, walk to the Mac.

---

## Technical Landscape

### KYLIDESCOPE Server (Express, port 3001)
- `routes/chat.ts` — SSE streaming chat endpoint (wire-routed)
- `routes/config.ts` — CRUD for wires, machines, models, API keys
- `routes/health.ts` — model + machine health polling
- `routes/fs.ts` — file tree + file read endpoints
- `engine/wire-router.ts` — resolves machine→model based on wires
- `providers/anthropic.ts` — Anthropic SDK streaming
- `providers/openai-compat.ts` — OpenAI/LM Studio/Ollama streaming
- `providers/registry.ts` — model ID → provider mapping

### HIT-C Android (Kotlin)
- `RelayClient.kt` — OkHttp SSE client that connects to relay server
- `DirectApiClient.kt` — Direct Anthropic API calls
- `ChatRepository.kt` — Room SQLite for local message persistence
- Uses encrypted Android Keystore for API keys
- Already speaks SSE streaming (OkHttp EventSource)

### Key Integration Points
1. **HIT-C `RelayClient.kt`** needs to point at KYLIDESCOPE's `/api/chat` endpoint instead of the Hono relay
2. **SSE format alignment** — both already use SSE, but message format may differ. HIT-C expects specific event types; KYLIDESCOPE sends `data:` chunks
3. **Chat history persistence** — currently Zustand-only (browser memory). Needs server-side persistence for multi-client sync. Add SQLite or JSON file storage on the server so both desktop and phone see the same history
4. **File endpoints** — HIT-C needs a file browser screen using `/api/fs/tree` and `/api/fs/read`
5. **Network discovery** — phone needs to find the Mac. Options: mDNS/Bonjour, fixed LAN IP, or QR code with connection URL

### What Already Works
- KYLIDESCOPE server already accepts HTTP requests and streams SSE responses
- Wire routing already resolves which model to call
- File tree and file read APIs already exist
- HIT-C already has SSE parsing infrastructure
- Both apps handle streaming token-by-token

### What Needs Building
1. **Server-side chat history** — persist messages so both clients share state
2. **SSE format bridge** — align HIT-C's expected event format with KYLIDESCOPE's output
3. **Mobile file browser** — new Android screen using existing FS endpoints
4. **Image attachment** — multipart upload endpoint on KYLIDESCOPE server + vision model routing
5. **Connection config** — HIT-C settings screen to enter KYLIDESCOPE server URL
6. **Optional: WebSocket upgrade** — for real-time sync of new messages across clients (SSE is server→client only)

---

## Architecture Decision

The phone should NOT run its own wire routing or model selection. It sends a message to KYLIDESCOPE with a machine ID (or uses a default), and the server handles routing through the existing wires. The phone is a thin client.

```
Phone (HIT-C)                    Mac (KYLIDESCOPE)
┌─────────────┐     WiFi/LAN     ┌──────────────────┐
│ Chat UI     │ ──── SSE ──────► │ Express Server    │
│ File Browse │ ──── REST ─────► │  → Wire Router    │
│ @ Copy      │                  │  → Provider       │
│ Screenshot  │ ── multipart ──► │  → Chat History   │
└─────────────┘                  └──────────────────┘
                                        │
                                   ┌────┴────┐
                                   │ Desktop │
                                   │ Browser │
                                   └─────────┘
```

---

## Start Here

1. Read KYLIDESCOPE's `packages/server/src/routes/chat.ts` to understand the current SSE format
2. Read HIT-C's `app/src/main/java/.../network/RelayClient.kt` to understand what the phone expects
3. Design the SSE format bridge (or decide to change one side)
4. Add server-side chat persistence
5. Update HIT-C to connect to KYLIDESCOPE

Ask "What are we working on?" after loading this brief.
