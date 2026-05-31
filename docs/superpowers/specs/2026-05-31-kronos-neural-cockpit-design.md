# KRONOS Neural Cockpit — Design Spec

**Date:** 2026-05-31
**Repo:** `AI-Agent-Setup/ai-command-center` (Next.js 15 / React 19 / TS)
**Author:** Claude (executor) — planned with Parth, grounded in Obsidian ADRs (2026-05-22)

## 1. Purpose

Upgrade the existing single-page "AI Command Center" dashboard into **KRONOS**, the
premium, interactive operator surface for the **PulseOS** AI operating system.
It must be a real control center bound to live local services — not a static mockup
and not a fake-execution demo.

## 2. Locked decisions (this session)

| Decision | Value | Source |
|---|---|---|
| Depth | Deep cockpit first; a few routes fully real, rest honest scaffolds | user |
| Execution | Claude implements; parallel subagents for inspect/review/QA/docs | user |
| Graph tech | Hand-rolled SVG + CSS animation, **no new npm deps** | user (overrides stale framer-motion ADR) |
| Queue | **Real** minimal staging API (`.pulseos/staged-instructions.jsonl`) | user |
| Branding | `PULSEOS / KRONOS — AI OPERATING SYSTEM`, magenta core `#ff2a85` | user + ADR-2026-05-22 |

## 3. Truthfulness ground-truth (verified this session)

- **Ollama (live):** 11 models installed — `qwen3-coder:30b`, `deepseek-coder:33b`,
  `deepseek-r1:32b`, `qwq:32b`, `qwen3.6:35b/27b`, `gemma4:e2b/e4b/26b/31b`,
  `nomic-embed-text`. Probed via `/api/tags` + `/api/ps`. **Never hardcode these.**
- **GitNexus (live):** index present (`.gitnexus/meta.json`: 352 nodes, 627 edges, 11 clusters, 28 flows).
- **Codex CLI (live):** `codex-cli 0.133.0` on PATH.
- **Obsidian vault (live):** scanned at `~/AI-Brain/Obsidian-Vault`.
- **Staging API:** **does not exist yet** — will be built (see §6).
- **RuFlo / Octogent / OpenClaw sub-states:** SIMULATED — render as `gated`, never `active`.

## 4. Information architecture (routing)

Per ADR "Cockpit at root, Observer as engineering debug":

| Route | Build level | Backing data |
|---|---|---|
| `/` Neural Cockpit | **Full premium** | live probes + queue API |
| `/agents` | Real | `/api/agents` |
| `/memory` | Real | `/api/obsidian` |
| `/system` | **Existing Dashboard preserved here** (moved off root, not deleted) | live |
| `/runs` | Runs timeline (mock, tagged) + **real queue** | mock + queue API |
| `/code` | Scaffold + real GitNexus panel | `/api/gitnexus` |
| `/observer` | Scaffold, amber DEBUG chrome + real event feed | `/api/events` |
| `/settings` | Scaffold — env/endpoint display (no secrets) | static/live |

Shared `<AppShell>` provides the left nav rail + top brand bar across all routes.

## 5. The cockpit (`/`)

### 5.1 Neural brain (centerpiece)
- SVG: magenta **PulseOS core** at center; **7 lobes** on an orbit ring, each a brain
  region with its own neon token. Animated tentacle links (CSS stroke-dash + glow).
- Lobes (locked 7-role tree, ADR-2026-05-22):

  | Lobe | Region | Children (models/tools) | Reality |
  |---|---|---|---|
  | Planner | Frontal Cortex | Codex CLI · Claude · qwq · qwen3.6:35b | REAL |
  | Coder | Motor Cortex | qwen3-coder:30b · Claude Code · **GitNexus** · qwen3.6:27b | REAL |
  | Critic | Prefrontal | deepseek-r1:32b · Codex Review · qwq | REAL |
  | Memory | Hippocampus | Obsidian vault · nomic-embed-text | REAL |
  | Summarizer | Temporal | gemma4:31b · gemma4:26b | SIMULATED |
  | Orchestrator | Cerebellum | RuFlo · OpenClaw · Octogent | SIMULATED |
  | Approval Gate | Amygdala | Policy · Allowlist · Human | REAL (gate) |

- GitNexus is a **tool inside Coder**, not a separate pipeline node (corrects the
  literal prompt). Pipeline strip visualizes: User → Planner → Coder (GitNexus maps
  impact) → Critic → Memory → Approval Gate → staged.

### 5.2 Inspector drawer
Extend existing `AgentDrawer`. On lobe/child click: status, region/role, child model
list (bound to live Ollama names), model route label, links, **honest commands**
(copy / run-safe only — never fake execute), last activity pulled from the live feed,
and a `LIVE`/`MOCK`/`SIMULATED` source badge.

### 5.3 Right rail
- **Live event feed** (existing SSE `/api/events`).
- **System health** (existing SSE ticks `/api/status`).
- **Model registry** — live Ollama list, each tagged by route (coding / reasoning /
  summaries / embeddings) from `MODEL_ROUTES`; "not detected → install command" empty state.
- **Queue drawer** (see §6) + **Approval Gate** panel.

## 6. Queue / staging backend (new, real, non-executing)

`app/api/queue/route.ts`:
- `GET` → read + parse `.pulseos/staged-instructions.jsonl` (append-only log).
- `POST` → validate, then append one staged instruction. Validation = ADR
  **forbidden-key recursive sweep** (`command`, `exec`, `run`, `dispatch`, `approve`,
  `secret`, `token`, …); body ≤ 4000 chars; server **derives** `sensitive` from a
  registry (client value ignored); verb must match `<role>.<child>.<verb>`.
- `PATCH` (or status field) → approve/reject flips a status in the log; **never executes**.
- Every item carries an honest handoff label, e.g.
  `"Staged for Claude Code — manual execution required"`,
  `"Queued to qwen3-coder:30b · staged only — execution bridge not enabled"`.
- No child process, no shell, no secrets returned.

## 7. Components (new / changed)

New: `AppShell`, `NavRail`, `NeuralBrain` (SVG), `Lobe`, `PipelineStrip`,
`ModelRegistry`, `QueueDrawer`, `ApprovalGate`, `SystemHealthPanel`, route pages.
Changed: `AgentDrawer` (lobe-aware), `Dashboard` (moves to `/system`), `globals.css`
(add magenta core token + per-lobe tokens + brain/orbit animations).
Untouched: `lib/probes.ts`, `lib/safe-commands.ts`, `/api/chat/command`,
`/api/actions/run-safe-command` (safety logic preserved verbatim).

## 8. Error / empty states

Every panel handles: loading (skeleton), live-probe-degraded (`error` field shown,
not a 500), and "service not detected" (with the install/setup command). Ollama down →
"Ollama not reachable — `ollama serve`". No vault → install/path hint. No queue file →
"No staged instructions yet."

## 9. Testing / acceptance

1. `npm run lint` and `npm run build` pass clean.
2. Playwright MCP: load every route, click ≥1 lobe → drawer opens, stage→approve a queue
   item, confirm no console errors and no dead buttons.
3. Model registry shows the **real 11 Ollama models** (assert against `ollama list`).
4. Existing `/system` dashboard + SSE still work.
5. No payload with a forbidden key is ever accepted by `/api/queue`.

## 10. Out of scope (named, not silently dropped)

- Real execution bridge for RuFlo/Octogent/OpenClaw (stays SIMULATED).
- `/code`, `/observer`, `/settings` deep builds (honest scaffolds this pass).
- Auth, persistence beyond the JSONL log, multi-user.
