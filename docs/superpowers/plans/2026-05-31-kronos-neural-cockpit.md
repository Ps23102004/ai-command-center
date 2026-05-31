# KRONOS Neural Cockpit Implementation Plan

> **For agentic workers:** Execute task-by-task. Verification = `npm run lint` + `npm run build` + Playwright MCP route checks (this repo has no unit-test runner; adding one would be a dependency install — out of scope). Steps use `- [ ]` tracking.

**Goal:** Turn the single-page AI Command Center into KRONOS — a multi-route, interactive PulseOS operator cockpit with a live 7-lobe neural brain, a real (non-executing) staging queue, and truthful live data.

**Architecture:** Next.js App Router. New `<AppShell>` (nav rail + brand bar) wraps every route. `/` renders a hand-rolled SVG `<NeuralBrain>` (magenta core + 7 lobes) driving the existing `<AgentDrawer>` as a lobe inspector, plus right-rail live panels. A new `/api/queue` route persists staged instructions to `.pulseos/staged-instructions.jsonl` with a forbidden-key sweep and never executes. The existing Dashboard moves verbatim to `/system`.

**Tech Stack:** Next.js 15, React 19, TypeScript, plain CSS (no new deps), SSE, Node fs/os probes.

---

## File structure

- Create `lib/queue.ts` — staging types, forbidden-key sweep, JSONL read/append/patch (server-only).
- Create `app/api/queue/route.ts` — GET/POST/PATCH handlers over `lib/queue.ts`.
- Create `lib/lobes.ts` — the locked 7-lobe role tree (client-safe data): id, name, region, neon token, child models/tools, reality (real|simulated|gate).
- Create `components/AppShell.tsx`, `components/NavRail.tsx` — shared chrome.
- Create `components/NeuralBrain.tsx`, `components/Lobe.tsx`, `components/PipelineStrip.tsx` — cockpit centerpiece.
- Create `components/ModelRegistry.tsx`, `components/SystemHealthPanel.tsx`, `components/QueueDrawer.tsx`, `components/ApprovalGate.tsx` — rail panels.
- Create `components/Cockpit.tsx` — `/` client orchestrator (fetches, owns selection + drawers).
- Create route pages: `app/cockpit-not-used` (none) — `app/runs/page.tsx`, `app/memory/page.tsx`, `app/agents/page.tsx`, `app/code/page.tsx`, `app/observer/page.tsx`, `app/settings/page.tsx`, `app/system/page.tsx`.
- Modify `app/page.tsx` → render `<Cockpit/>`. `app/layout.tsx` → wrap in `<AppShell>`. `components/AgentDrawer.tsx` → accept optional lobe context. `app/globals.css` → magenta core token, per-lobe tokens, brain/orbit/nav styles.
- Untouched: `lib/probes.ts`, `lib/safe-commands.ts`, `app/api/chat/command`, `app/api/actions/run-safe-command`, `data/mock.ts`, `lib/types.ts` (additive only).

---

## Task 1 — Real queue/staging API (no execution)

**Files:** Create `lib/queue.ts`, `app/api/queue/route.ts`; add types to `lib/types.ts`.

- [ ] **Step 1: Types** in `lib/types.ts` (append):
  `StagedStatus = "staged"|"approved"|"rejected"`; `StagedItem = { id; verb; role; child; title; handoff; sensitive; status; createdAt; }`; `QueueResponse = Probe & { items: StagedItem[] }`.
- [ ] **Step 2: `lib/queue.ts`** — server-only. Constants: `FORBIDDEN_KEYS = ["command","exec","run","dispatch","approve","spawn","shell","secret","token","password","apikey","api_key"]`; `VERB_RE = /^[a-z]+\.[a-z0-9-]+\.[a-z]+$/`; `MAX_BODY = 4000`; file path `path.join(process.cwd(), ".pulseos", "staged-instructions.jsonl")`.
  - `sweepForbidden(obj): string|null` — recursive walk of keys/nested objects+arrays, returns first offending key or null.
  - `deriveSensitive(role, child): boolean` — server-derived from a small registry (e.g. orchestrator/openclaw = true). Client value ignored.
  - `readQueue(): Promise<StagedItem[]>` — read file, parse line-by-line, skip bad lines; missing file → `[]`.
  - `appendItem(input): Promise<{ok;item?;error?}>` — validate verb regex, body length, forbidden sweep; build item with `status:"staged"`, generated id (`stg_` + timestamp + counter, no Math.random — use `process.hrtime.bigint()`), honest `handoff` label by child; `fs.mkdir` `.pulseos` then `appendFile`.
  - `setStatus(id, status): Promise<{ok;error?}>` — read all, flip matching id to approved|rejected, rewrite file. Never executes anything.
- [ ] **Step 3: `app/api/queue/route.ts`** — `runtime="nodejs"`, `dynamic="force-dynamic"`. `GET` → `{source:"live", checkedAt, items}`. `POST` → parse JSON, call `appendItem`, 400 on validation error with the offending key named. `PATCH` → `{id,status}` → `setStatus`, reject status not in {approved,rejected}.
- [ ] **Step 4: Verify** — `npm run lint`; `curl -XPOST .../api/queue -d '{"verb":"coder.qwen.refactor","title":"x"}'` returns staged item; a body containing `{"command":"rm"}` returns 400 naming `command`; `GET` lists items; `PATCH` approves.
- [ ] **Step 5: Commit** `feat: real non-executing staging queue API`.

## Task 2 — Lobe data model + design tokens

**Files:** Create `lib/lobes.ts`; modify `app/globals.css`.

- [ ] **Step 1:** `lib/lobes.ts` exports `LOBES: Lobe[]` (7 entries from spec §5.1) with fields `{id,name,region,token,children:{label,kind:"model"|"tool"|"human",match?}[],reality:"real"|"simulated"|"gate",probeKey?}`. `match` lets the UI bind a child to a live Ollama model name (e.g. `qwen3-coder`).
- [ ] **Step 2:** `globals.css` — add tokens `--magenta:#ff2a85` and per-lobe `--lobe-planner` … `--lobe-gate`; add keyframes `pulse-core`, `orbit-spin`, `tentacle-flow` (stroke-dashoffset), `.simulated` badge style. Reuse existing tone vars.
- [ ] **Step 3: Verify** lint passes. **Commit** `feat: 7-lobe model + cockpit design tokens`.

## Task 3 — AppShell + nav (all routes share chrome)

**Files:** Create `components/AppShell.tsx`, `components/NavRail.tsx`; modify `app/layout.tsx`.

- [ ] **Step 1:** `NavRail` — links: Cockpit `/`, Agents `/agents`, Runs `/runs`, Memory `/memory`, Code `/code`, System `/system`, Observer `/observer`, Settings `/settings`. `usePathname()` for active state. Icons = inline SVG.
- [ ] **Step 2:** `AppShell` — grid: fixed nav rail + brand bar reading `PULSEOS / KRONOS — AI OPERATING SYSTEM` + `{children}`. Client component.
- [ ] **Step 3:** `layout.tsx` wraps `{children}` in `<AppShell>`.
- [ ] **Step 4: Verify** `npm run build`; every route renders the rail. **Commit** `feat: shared AppShell + nav rail`.

## Task 4 — Move existing Dashboard to /system

**Files:** Create `app/system/page.tsx`; modify `app/page.tsx` later (Task 6).

- [ ] **Step 1:** `app/system/page.tsx` → `import { Dashboard }` and render it. No change to `Dashboard.tsx` internals (preserve working backend wiring).
- [ ] **Step 2: Verify** `/system` shows the full original dashboard + SSE still streams. **Commit** `refactor: host existing dashboard at /system`.

## Task 5 — Neural brain + lobe inspector

**Files:** Create `components/NeuralBrain.tsx`, `components/Lobe.tsx`, `components/PipelineStrip.tsx`; modify `components/AgentDrawer.tsx`.

- [ ] **Step 1:** `NeuralBrain` (SVG `viewBox 0 0 600 600`): magenta core circle (class `core` → `pulse-core`); 7 lobes positioned on a ring via `cos/sin(i/7*2π)`; tentacle `<path>` from core to each lobe with `tentacle-flow`. Lobe color = its token. Each lobe `onClick` → `onSelect(lobeId)`. `aria-label`/`role="button"` per lobe. Lobe reality drives a small badge (LIVE/SIM/GATE) and dimming for simulated.
- [ ] **Step 2:** Bind live status: prop `models: LocalModel[]`, `agents: Agent[]`. A lobe child with `match` resolves to an installed model → shows green dot; unresolved → "not detected". Lobe ring pulse only when its backing probe is live.
- [ ] **Step 3:** `PipelineStrip` — horizontal: User → Planner → Coder (GitNexus impact) → Critic → Memory → Approval Gate → Staged. Current stage highlighted from queue/agents state; pure presentational.
- [ ] **Step 4:** `AgentDrawer` — add optional `lobe?: Lobe` prop. When present, render region/role, children list (each child model bound to live Ollama presence), reality badge, and existing honest actions (copy / run-safe only). Keep all existing agent-id behavior intact (back-compat).
- [ ] **Step 5: Verify** build; Playwright: click each lobe → drawer opens with correct children; simulated lobes show SIM badge, never "active". **Commit** `feat: interactive 7-lobe neural brain + lobe inspector`.

## Task 6 — Cockpit page (`/`) + rail panels

**Files:** Create `components/Cockpit.tsx`, `components/ModelRegistry.tsx`, `components/SystemHealthPanel.tsx`, `components/QueueDrawer.tsx`, `components/ApprovalGate.tsx`; modify `app/page.tsx`.

- [ ] **Step 1:** `ModelRegistry` — props `ollama: OllamaInfo|null`. Lists real installed models, each tagged by `MODEL_ROUTES` (coding/reasoning/summaries/embeddings). Ollama unreachable → empty state "Ollama not reachable — run `ollama serve`". Never hardcodes models.
- [ ] **Step 2:** `SystemHealthPanel` — props `system: SystemStatus|null`: CPU load bar, mem used/total, host/app uptime, node version, active/total agents. Loading skeleton + degraded state.
- [ ] **Step 3:** `QueueDrawer` — fetches `GET /api/queue`; lists staged items with handoff label + status chip; a "Stage instruction" form POSTs a safe verb (`<role>.<child>.<verb>`) + title; shows the server's forbidden-key rejection inline. Empty state "No staged instructions yet."
- [ ] **Step 4:** `ApprovalGate` — for `staged` items shows Approve/Reject → `PATCH /api/queue`; explicit caption "Approval gates staging only — KRONOS never executes." Optimistic update with reject-in-place on error.
- [ ] **Step 5:** `Cockpit` — client orchestrator: reuses `Dashboard`'s fetch/SSE pattern (agents, models, status, gitnexus, obsidian, openclaw, events). Layout: `NeuralBrain` + `PipelineStrip` center; right rail = `SystemHealthPanel`, `ModelRegistry`, `EventStream` (reuse), `QueueDrawer`/`ApprovalGate`. Owns selected lobe → `AgentDrawer`.
- [ ] **Step 6:** `app/page.tsx` → `<Cockpit/>`.
- [ ] **Step 7: Verify** build; Playwright on `/`: brain renders, model registry == real `ollama list`, stage→approve a queue item persists across reload, no console errors. **Commit** `feat: KRONOS cockpit page + live rail panels`.

## Task 7 — Honest route pages

**Files:** Create `app/agents/page.tsx`, `app/memory/page.tsx`, `app/runs/page.tsx`, `app/code/page.tsx`, `app/observer/page.tsx`, `app/settings/page.tsx`.

- [ ] **Step 1:** `/agents` (client) — fetch `/api/agents`, grid of real agent/lobe cards reusing `AgentCard` + drawer.
- [ ] **Step 2:** `/memory` (client) — fetch `/api/obsidian`: vault path, note count, recent notes list with `obsidian://` open links; not-found state with path hint.
- [ ] **Step 3:** `/runs` (client) — runs timeline from `data/mock.ts` (clearly MOCK-tagged) + live `QueueDrawer` (real). Reuse `WorkflowCard`/`GitNexusWorkflowPanel`.
- [ ] **Step 4:** `/code` (client) — fetch `/api/gitnexus`: index stats, repo name, last commit, "run `npx gitnexus analyze`" empty state.
- [ ] **Step 5:** `/observer` (client) — amber DEBUG chrome + live `EventStream` (SSE) + raw probe JSON viewer. Clearly an engineering view.
- [ ] **Step 6:** `/settings` — env/endpoint display (Ollama host, OpenClaw port, vault path) and route map; **no secrets**, read-only.
- [ ] **Step 7: Verify** build; Playwright visits each route — nav works, no dead buttons, honest empty/error states. **Commit** `feat: agents/memory/runs/code/observer/settings routes`.

## Task 8 — Update Obsidian notes

**Files:** Create `/Volumes/Project Dev/AI-Brain/Obsidian-Vault/06 - AI Setup/KRONOS Neural Cockpit — 2026-05-31 Build.md`.

- [ ] **Step 1:** Write a build note: what shipped, route map, the real queue API + safety model, the model-routing table (real Ollama models), and explicit SIMULATED list. Link to the spec/plan paths.
- [ ] **Step 2:** Do NOT edit existing ADRs (they're decisions of record). Additive only.

## Task 9 — Final verification + Codex-style review

- [ ] **Step 1:** `npm run lint` clean; `npm run build` clean.
- [ ] **Step 2:** Playwright sweep of all 8 routes; confirm: real model list, lobe clicks, queue stage/approve, no console errors, no fake "execute" controls.
- [ ] **Step 3:** GitNexus impact note + a written Codex-style architecture/diff review summary (risk, truthfulness, safety) in the final answer.
- [ ] **Step 4:** Leave commits on `feat/kronos-neural-cockpit` (no merge to main without user say-so).

---

## Self-review notes
- Spec §6 queue → Task 1. §5.1 brain/lobes → Tasks 2,5. §5.3 rail → Task 6. §4 routing → Tasks 3,4,6,7. §8 empty states → Tasks 6,7. §9 testing → Task 9. Branding → Task 3. Obsidian → Task 8. All spec sections covered.
- No new npm dependency anywhere. No shell/child-process from cockpit. Queue never executes.
