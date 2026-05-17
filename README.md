# AI Command Center

A small but polished **full-stack demo dashboard** — a futuristic, dark-mode
"AI Operating System" command-center. It visualizes the status of an AI dev
stack: planning/review agents, local models, the memory vault, and workflow
pipelines.

> **Demo / test project.** All data is mock JSON. No database, no live
> services, no API keys, no paid APIs. Built to be run locally.

![AI Command Center dashboard](docs/screenshot.png)

## Stack

| Layer    | Tech                                            |
| -------- | ----------------------------------------------- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript   |
| Backend  | Next.js route handlers (`app/api/*`)            |
| Styling  | Plain CSS + CSS variables (no UI framework)     |
| Data     | Static typed mock JSON (`data/mock.ts`)         |

One install, one command to run. No DB.

## Run it

```bash
cd "ai-command-center"
npm install
npm run dev
```

Open <http://localhost:3000>.

Other scripts:

```bash
npm run build   # production build + type-check + lint
npm run start   # serve the production build
npm run lint    # ESLint only
```

## Backend API

The dashboard imports mock data directly, but the same data is exposed as a
JSON API (open these in the browser or `curl` them):

| Route            | Returns                                          |
| ---------------- | ------------------------------------------------ |
| `/api/agents`    | AI OS agent status cards                         |
| `/api/models`    | Local LLM (Ollama) runtime status                |
| `/api/vault`     | Obsidian vault / memory index status             |
| `/api/workflows` | Recent GitNexus/Helix runs + active pipelines    |
| `/api/system`    | Top-level command-center summary metrics         |

## What's on the dashboard

- **Summary metrics** — active agents, queued tasks, CPU, memory
- **AI OS Agents** — Codex, Claude, GitNexus, OpenClaw, RuFlo, Octogent,
  Ollama, Obsidian (status, health, latency, tasks)
- **Local Models** — Ollama model table (size, state, tok/s, context)
- **Obsidian Vault** — notes, embeddings, indexed folders, sync state
- **GitNexus / Helix Workflows** — recent runs with step timelines
- **Active Pipelines** — running orchestration pipelines with progress

## Project layout

```
ai-command-center/
  app/
    api/{agents,models,vault,workflows,system}/route.ts   backend API
    globals.css      dark futuristic theme (CSS variables)
    layout.tsx
    page.tsx         dashboard composition
  components/        UI components (1 client: LiveClock)
  data/mock.ts       single source of truth for demo data
  lib/types.ts       shared types + status->tone map
  lib/formatters.ts  duration / relative-time / percent helpers
```

## How it was built

Planned and reviewed with **Codex** (planner/reviewer), implemented by
**Claude** (executor) — the AI OS workflow this dashboard itself depicts.
