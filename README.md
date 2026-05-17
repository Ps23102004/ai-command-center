# AI Command Center

An **interactive, real-time control dashboard** for an AI dev stack — a dark
futuristic "AI Operating System" command surface. Clickable agent cards open
detail drawers; system metrics and an event feed stream live over SSE; a local
LLM console runs prompts against Ollama.

> **Demo / test project.** No database, no secrets, no paid APIs. Some data is
> probed **live** from local services; the rest is clearly tagged **MOCK**.

![AI Command Center dashboard](docs/screenshot.png)

## Stack

| Layer     | Tech                                                      |
| --------- | --------------------------------------------------------- |
| Frontend  | Next.js 15 (App Router), React 19, TypeScript             |
| Backend   | Next.js route handlers (`app/api/*`)                      |
| Real-time | Server-Sent Events (`/api/events`) + `EventSource`        |
| Styling   | Plain CSS + CSS variables (no UI framework)               |
| Data      | Live probes (Node `os`/`fs`/`fetch`) + tagged mock JSON   |

No new dependencies beyond the Next.js baseline. One `npm install`, one command to run.

## Run it

```bash
cd "ai-command-center"
npm install
npm run dev        # http://localhost:3000
```

Other scripts: `npm run build` · `npm run start` · `npm run lint`.

Optional env overrides (all have sane defaults):

```bash
OLLAMA_HOST=http://127.0.0.1:11434     # local LLM runtime
OPENCLAW_PORT=18789                    # OpenClaw gateway port
OBSIDIAN_VAULT_PATH=~/AI-Brain/Obsidian-Vault   # vault to scan
```

## Live vs mock data

| Probed **LIVE**                                  | **MOCK** (no live source)        |
| ------------------------------------------------ | -------------------------------- |
| System metrics — Node `os`                       | Claude workflow state            |
| Ollama models — `:11434/api/tags` + `/api/ps`    | RuFlo, Octogent agents           |
| GitNexus index — `.gitnexus/meta.json`           | Workflow runs + pipelines        |
| Obsidian vault — bounded filesystem scan         | OpenClaw iMessage / allowlist    |
| OpenClaw gateway — loopback reachability check   |                                  |
| Codex CLI — `codex --version`                    |                                  |

Every status is tagged `LIVE` or `MOCK` in the UI.

## API

| Route                            | Method | Purpose                              |
| -------------------------------- | ------ | ------------------------------------ |
| `/api/status`                    | GET    | Live host/system metrics             |
| `/api/agents`                    | GET    | All 8 agents (live where probeable)  |
| `/api/models`                    | GET    | Ollama installed + loaded models     |
| `/api/gitnexus`                  | GET    | GitNexus index status                |
| `/api/openclaw`                  | GET    | Gateway reachability                 |
| `/api/obsidian`                  | GET    | Vault note count + recent notes      |
| `/api/workflows`                 | GET    | Workflow runs + pipelines (mock)     |
| `/api/events`                    | GET    | SSE — live metric ticks + log feed   |
| `/api/actions/run-safe-command`  | POST   | Run ONE allowlisted read-only command|
| `/api/chat/command`              | POST   | Ask box — text-in/out to Ollama      |

## Safety

- `run-safe-command` executes only entries from a **fixed allowlist** of
  read-only commands (`lib/safe-commands.ts`) — `execFile`, no shell, scrubbed
  env, timeout, capped output. The client cannot supply a binary or arguments.
- `chat/command` is strictly text-in / text-out to the local Ollama runtime —
  it **never** executes a command, regardless of prompt or model output.
- Command actions are confirmation-gated; non-allowlisted "actions" are
  copy-to-clipboard only. Opened URLs are restricted to loopback / `obsidian://`.
- No secrets, tokens, or env values are returned or rendered.

## Project layout

```
app/api/*         10 route handlers (live probes, SSE, POST actions)
components/        client components — Dashboard, AgentDrawer, LocalLLMConsole…
lib/probes.ts      server-side live probes
lib/safe-commands.ts   allowlisted read-only command map
lib/agents-meta.ts middle-of-card content + model routing
data/mock.ts       mock-only data (workflows, Claude state)
```

## How it was built

Planned and reviewed with **Codex** (planner/reviewer), implemented by
**Claude** (executor) — the AI OS workflow this dashboard depicts.
