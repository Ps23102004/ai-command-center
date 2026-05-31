# Execution Layer Phase 1 — Design Spec

**Date:** 2026-05-31
**Repo:** `AI-Agent-Setup/ai-command-center` (Next.js 15 / React 19 / TS)
**Status:** approved — implementing
**Builds on:** the real, non-executing staging queue (`lib/queue.ts`) and the
interaction-completion task layer (`lib/tasks.ts`).

## 1. Purpose

Turn the cockpit's mock task cards into a **minimum real orchestration layer**:
a persisted execution state machine, an agent-adapter abstraction, a capability
registry, a task-ownership graph, and a real lifecycle event stream — **without
any autonomous shell execution** and **without simulating connections that do
not exist**.

## 2. Locked decisions

| Decision | Value |
|---|---|
| Execution model | **Human-driven, zero shell.** KRONOS owns state/logs/times; the operator drives `start/complete/fail`. Manual adapter is the only real runner. Claude/Codex/LLM adapters report honest availability + format handoffs; `canAutoRun:false`. |
| Mock tasks | **Real layer on top.** Real executions (queue-driven) shown as LIVE; existing per-node demo tasks kept but their fake `%` bars become honest status chips, still tagged DEMO. |
| Agent assignment | **Auto-derived** from the staged verb's child on approval; reassignable to Manual if the derived agent is unavailable. |
| Event delivery | **Extend `/api/events`** (one SSE) with real `task.*` events + replay; no second stream. |
| Persistence | Separate `.pulseos/executions.jsonl` (state) + `.pulseos/events.jsonl` (append-only log). `staged-instructions.jsonl` unchanged. |

## 3. Status levels (honest — Req 3)

A single `CapabilityStatus` used everywhere:

| Status | Meaning | Example |
|---|---|---|
| `connected` | Live persistent service reachable **now** | Ollama serving · Obsidian vault on disk · OpenClaw gateway up |
| `available` | Installed/detected CLI usable on demand | Codex `--version` ok · Claude CLI detected · GitNexus index present |
| `unavailable` | Configured/expected but probe failed right now | Ollama installed but `ollama serve` down · gateway port closed |
| `unknown` | No probe path exists | Claude Code running as host agent — not locally probeable |
| `not-configured` | Never set up / not installed / no endpoint | Octogent · RuFlo (dormant) |

No probe ever returns `connected`/`available` without a successful check. This is
the enforcement point for "no simulated connections" (Req 4, 6).

## 4. Capability Registry (Req 1) — `lib/registry/`

The single source of truth for availability/version/capabilities/last-check.
Powers the **System** and **Settings** pages and feeds the execution adapters.

- `types.ts` — `CapabilityStatus`, `CapabilityProvider`
  `{ id, label, kind: "agent"|"tool", status, version?, capabilities: string[], detail, configured, lastCheckedAt }`.
- `providers.ts` — static provider catalog with declared capabilities + a probe
  binding per provider (reusing `lib/probes.ts`):
  - **Codex** (agent) — planning, review, reasoning · probe `probeCodex()` → `available`+version / `not-configured`
  - **Claude** (agent) — coding, editing, implementation · probe `claude --version` → `available` / `unknown`
  - **Local LLM / Ollama** (agent) — local inference, coding, embeddings · probe `probeOllama()` → `connected` / `unavailable` / `not-configured`
  - **Manual / Human** (agent) — approval, manual execution, judgment · always `connected`
  - **GitNexus** (tool) — dependency graph, impact analysis · probe `probeGitNexus()` → `available` / `not-configured`
  - **Obsidian** (tool) — memory, notes, knowledge · probe `probeObsidian()` → `connected` / `not-configured`
  - **OpenClaw** (tool) — gateway, messaging · probe `probeOpenClaw()` → `connected` / `unavailable` / `not-configured`
  - **RuFlo** (tool) — orchestration, fan-out · no probe → `not-configured`
  - **Octogent** (tool) — control surface, dashboard · no probe → `not-configured`
- `registry.ts` — `buildRegistry(): Promise<CapabilityProvider[]>` runs all probes
  in parallel, stamps `lastCheckedAt`, maps each result to a `CapabilityStatus`.
- API: `app/api/registry/route.ts` GET → `{ source:"live", checkedAt, providers }`.

## 5. Execution engine (Req 2) — `lib/execution/`

Server-only. **No `child_process` / `exec` / `spawn` / `shell` / `eval`** — mirrors
the `lib/queue.ts` safety header and is guarded by an architecture grep in QA.

- `types.ts`
  - `AgentKind = "manual" | "claude" | "codex" | "local-llm"`
  - `ExecutionStatus = "queued" | "running" | "completed" | "failed" | "cancelled"`
  - `Ownership = { createdBy, assignedTo, reviewedBy, currentOwner }`
  - `Execution = { id, stagedId, verb, role, child, title, agent: AgentKind, status, ownership, createdAt, startedAt?, endedAt?, logs: LogEntry[], error? }`
  - `ExecutionEvent = { id, ts, type: "task.created"|"task.approved"|"task.started"|"task.completed"|"task.failed"|"task.cancelled", executionId, agent, title, owner, detail? }`
- `state-machine.ts` — pure `canTransition(from,to)` guard + `nextOwner(status, ownership)`. Legal edges: `queued→running`, `running→completed|failed`, `queued|running→cancelled`. Everything else rejected.
- `ownership.ts` — derive `createdBy` (operator), `reviewedBy` (operator, at approval), `assignedTo` (derived agent), and recompute `currentOwner` per transition: staged/queued→creator, running→assignee, terminal→reviewer (handed back to a human for verification).
- `adapters.ts` — `AgentAdapter` interface
  `{ kind, label, capabilities, availability(): CapabilityStatus (from registry), handoff(exec): string, canAutoRun: boolean, /* future: start/poll/cancel */ }`
  + `manual`, `claude`, `codex`, `localLlm` impls + `deriveAgent(child)` + `adapterFor(kind)`.
- `engine.ts` — `createFromApproval(staged)` (refuses unless `staged.status==="approved"`; derives agent + ownership), `start`, `complete`, `fail`, `cancel`, `appendLog`, `list`, `get`. Persists to `.pulseos/executions.jsonl`; sweeps operator log/error text keys with `sweepForbidden`. `start` of a non-manual agent checks registry availability and refuses (honest) when not `connected`/`available`, prompting reassignment to Manual.
- `events-bus.ts` — `globalThis`-pinned `EventEmitter` (survives HMR) + append to `.pulseos/events.jsonl`. `publish(evt)` → broadcast to SSE subscribers + persist. `recent(n)` for replay. `subscribe(fn)` / `unsubscribe`.

## 6. APIs

- `app/api/executions/route.ts` — `GET` list · `POST {stagedId, agent?}` create-from-approval · `PATCH {id, action, logs?, error?}` guarded transition (forbidden-key swept; illegal transition → 400).
- `app/api/registry/route.ts` — `GET` capability registry.
- `app/api/events/route.ts` *(extended)* — subscribes to the bus; on connect replays recent `events.jsonl`; emits each `ExecutionEvent` as both a structured `task` SSE event and a `log` `DashEvent` (so the existing Observer feed shows it with no UI change). System `tick`/`log` heartbeats unchanged.
- `app/api/queue/route.ts` *(extended)* — `PATCH` `approved` → also `engine.createFromApproval`. Reject unchanged. Approval stays mandatory.

## 7. UI (reuse existing components/classes — NO redesign)

- `components/CapabilityRegistryPanel.tsx` — table of providers: label, status chip (5 levels), version, capability pills, relative last-check. Used on **/system** and **/settings**.
- `components/ExecutionsPanel.tsx` — LIVE executions on **/runs**: status chip, ownership row (created-by · reviewed-by · assigned-to · owner-now), Start/Complete/Fail/Cancel operator controls, logs viewer, agent-unavailable notice + reassign-to-Manual.
- **/runs** — ExecutionsPanel above the timeline; demo timeline `%` bars → status chips, still DEMO-tagged.
- **/observer** — real `task.*` events appear in the existing feed (Req 4).
- **/agents** + cockpit node inspectors — real per-node executions (LIVE) when present + honest registry availability badge; demo tasks stay tagged.
- `app/globals.css` — add status-chip + capability-pill + ownership-row classes only (reuse existing tokens).

## 8. Safety (Req 5)

- No process/shell APIs in `lib/execution` (QA greps to enforce).
- Approval gate mandatory: engine refuses to create an execution unless the staged
  item is `approved`.
- All transitions guarded at API boundary + engine; illegal → 400.
- Operator-supplied logs/error swept for forbidden keys.
- Manual-only execution; `canAutoRun:false` for every adapter in Phase 1.

## 9. Future-ready (Req 7)

`AgentAdapter` reserves a `start/poll/cancel` runner contract. Connecting Claude
Code / Codex CLI / Octogent / GitNexus / OpenClaw / RuFlo later = implement the
interface + flip `canAutoRun`. The engine calls adapters polymorphically; the
cockpit and APIs do not change.

## 10. Testing (matches repo `scripts/*.mjs` convention — no test runner installed)

- Extend `scripts/qa-cockpit.mjs`: e2e `stage → approve → execution queued → start
  → running → complete`; assert illegal transition (`start` on completed) → 400;
  assert real `task.*` events arrive on the SSE stream; assert registry endpoint
  returns honest statuses; grep `lib/execution` for banned process APIs.
- `npm run lint` + `npm run build` green.

## 11. Remaining mocked after Phase 1 (named)

Per-node demo tasks in `lib/tasks.ts` (DEMO); auto-running adapters (interface
exists, `canAutoRun:false`); Octogent/GitNexus/OpenClaw/RuFlo *runners* (dormant —
registry reports honest status); Workflow-runs / pipelines panels (MOCK).
