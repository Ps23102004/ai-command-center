// Shared task / status layer for KRONOS nodes (lobes + agents).
//
// HONESTY MODEL
//   There is NO live task runner in this build. Every task below is therefore
//   demo data tagged `mock` (a runner would make it real) or `simulated` (the
//   backing subsystem is built but dormant). Nothing here is presented as a
//   live, executing task. The UI must surface `kind` next to every task so the
//   operator is never misled. The one genuinely live signal — the GitNexus
//   index, the Obsidian vault, installed Ollama models — is probed elsewhere
//   (lib/probes.ts) and shown as LIVE; tasks are the orchestration layer that
//   does not exist yet.
//
// Pure data — safe to import in client components (no server-only imports, and
// no Date.now() in the render path: `updated` is a fixed display string so the
// server and client render identical HTML, avoiding hydration mismatch).

export type TaskKind = "live" | "mock" | "simulated";
export type TaskState = "queued" | "running" | "blocked" | "done";

export type AgentTask = {
  id: string;
  title: string;
  description: string;
  state: TaskState;
  progress: number; // 0-100
  assigned: string; // connected model / tool that would run this
  updated: string; // human display string ("3m ago") — deterministic, no Date
  route: string; // where to go to act on this task
  kind: TaskKind;
};

export type ActivityEntry = { at: string; text: string };

export type NodeRoute = { href: string; label: string };

// Where each node's "open the related route" button points. Covers both the
// 7 brain lobes and the 8 probed agents so the cockpit and /agents share one
// source of truth. (Per the cockpit spec: Coder→/code, Planner/Codex→/runs,
// Memory/Obsidian→/memory, GitNexus→/code, Queue/Approval→/runs, Models→/settings.)
export const NODE_ROUTE: Record<string, NodeRoute> = {
  // lobes
  planner: { href: "/runs", label: "Open Runs & Queue" },
  coder: { href: "/code", label: "Open Code Intelligence" },
  critic: { href: "/agents", label: "Open Agent roster" },
  memory: { href: "/memory", label: "Open Memory vault" },
  summarizer: { href: "/agents", label: "Open Agent roster" },
  orchestrator: { href: "/agents", label: "Open Agent roster" },
  gate: { href: "/runs", label: "Open the Approval Gate" },
  // agents (probed)
  codex: { href: "/runs", label: "Open Runs & Queue" },
  claude: { href: "/agents", label: "Open Agent roster" },
  gitnexus: { href: "/code", label: "Open Code Intelligence" },
  openclaw: { href: "/agents", label: "Open Agent roster" },
  ruflo: { href: "/agents", label: "Open Agent roster" },
  octogent: { href: "/agents", label: "Open Agent roster" },
  ollama: { href: "/settings", label: "Open Settings · endpoints" },
  obsidian: { href: "/memory", label: "Open Memory vault" },
};

export function routeForNode(id: string): NodeRoute {
  return NODE_ROUTE[id] ?? { href: "/runs", label: "Open Runs & Queue" };
}

// Per-node demo tasks. Keyed by node id (lobe id OR agent id — several ids are
// shared/aliased below). Marked mock/simulated honestly.
const T = (t: AgentTask): AgentTask => t;

export const NODE_TASKS: Record<string, AgentTask[]> = {
  planner: [
    T({ id: "pln-1", title: "Frame: interaction-completion pass", description: "Draft the plan to wire every clickable element to a useful destination.", state: "running", progress: 55, assigned: "Codex CLI", updated: "2m ago", route: "/runs", kind: "mock" }),
    T({ id: "pln-2", title: "Plan: cockpit node inspectors", description: "Decompose the inspector into status, tasks, activity, route, stage box.", state: "done", progress: 100, assigned: "Claude", updated: "11m ago", route: "/runs", kind: "mock" }),
    T({ id: "pln-3", title: "Estimate blast radius before edits", description: "Queue a GitNexus impact scan for changed symbols.", state: "queued", progress: 0, assigned: "qwq:32b", updated: "just now", route: "/code", kind: "mock" }),
  ],
  coder: [
    T({ id: "cod-1", title: "Implement node task layer", description: "Add lib/tasks.ts and thread it through the inspector + routes.", state: "running", progress: 70, assigned: "qwen3-coder:30b", updated: "1m ago", route: "/code", kind: "mock" }),
    T({ id: "cod-2", title: "Wire stage-instruction box", description: "POST staged instructions to the safe queue API (never executes).", state: "running", progress: 40, assigned: "Claude Code", updated: "3m ago", route: "/runs", kind: "mock" }),
    T({ id: "cod-3", title: "GitNexus impact: LobeInspector", description: "Map callers before editing the inspector component.", state: "blocked", progress: 20, assigned: "GitNexus", updated: "6m ago", route: "/code", kind: "mock" }),
  ],
  critic: [
    T({ id: "crt-1", title: "Review: clickability audit diff", description: "Check that no interaction is dead, blank, or fake.", state: "queued", progress: 0, assigned: "deepseek-r1:32b", updated: "just now", route: "/agents", kind: "mock" }),
    T({ id: "crt-2", title: "Final review before staging", description: "Codex review of the completed diff.", state: "queued", progress: 0, assigned: "Codex Review", updated: "5m ago", route: "/runs", kind: "mock" }),
  ],
  memory: [
    T({ id: "mem-1", title: "Record decision: completion pass", description: "Write an ADR-style note to the Obsidian vault.", state: "running", progress: 30, assigned: "Obsidian vault", updated: "4m ago", route: "/memory", kind: "mock" }),
    T({ id: "mem-2", title: "Embed recent notes", description: "Refresh embeddings for semantic recall.", state: "blocked", progress: 0, assigned: "nomic-embed-text", updated: "9m ago", route: "/memory", kind: "simulated" }),
  ],
  summarizer: [
    T({ id: "sum-1", title: "Summarize today's runs", description: "Lightweight local summary of workflow activity.", state: "queued", progress: 0, assigned: "gemma4:31b", updated: "12m ago", route: "/agents", kind: "simulated" }),
  ],
  orchestrator: [
    T({ id: "orc-1", title: "Fan out reviewed plan (dormant)", description: "Would split a plan across parallel agents — no execution bridge.", state: "blocked", progress: 0, assigned: "RuFlo", updated: "—", route: "/agents", kind: "simulated" }),
  ],
  gate: [
    T({ id: "gat-1", title: "Awaiting approvals", description: "Staged instructions wait here for a human decision. Nothing auto-runs.", state: "queued", progress: 0, assigned: "Human", updated: "live", route: "/runs", kind: "mock" }),
  ],
};

// Agent-id aliases so /agents and the cockpit can share tasks. Agents that map
// onto a lobe reuse its task list; the rest get their own honest entries.
NODE_TASKS.codex = NODE_TASKS.planner;
NODE_TASKS.claude = NODE_TASKS.coder;
NODE_TASKS.gitnexus = [
  T({ id: "gnx-1", title: "Index repo into call graph", description: "Build symbols + relationships for impact analysis.", state: "done", progress: 100, assigned: "GitNexus CLI", updated: "live", route: "/code", kind: "mock" }),
  T({ id: "gnx-2", title: "Blast-radius scan: changed files", description: "Upstream callers of edited symbols.", state: "running", progress: 65, assigned: "ladybugdb", updated: "3m ago", route: "/code", kind: "mock" }),
];
NODE_TASKS.obsidian = NODE_TASKS.memory;
NODE_TASKS.ollama = [
  T({ id: "olm-1", title: "Serve local coder model", description: "qwen3-coder loaded for offline code tasks.", state: "running", progress: 100, assigned: "qwen3-coder:30b", updated: "live", route: "/settings", kind: "mock" }),
];
NODE_TASKS.openclaw = [
  T({ id: "ocl-1", title: "Gateway heartbeat", description: "Local web/action provider gateway — sub-states cannot be probed here.", state: "running", progress: 100, assigned: "OpenClaw gateway", updated: "live", route: "/agents", kind: "simulated" }),
];
NODE_TASKS.ruflo = NODE_TASKS.orchestrator;
NODE_TASKS.octogent = [
  T({ id: "oct-1", title: "Render control surface (dormant)", description: "Visual dashboard for running agents — built but not running.", state: "blocked", progress: 0, assigned: "Octogent dashboard", updated: "—", route: "/agents", kind: "simulated" }),
];

export function tasksForNode(id: string): AgentTask[] {
  return NODE_TASKS[id] ?? [];
}

export type TaskSummary = {
  total: number;
  running: number;
  queued: number;
  blocked: number;
  done: number;
  avgProgress: number; // across non-done tasks, rounded
  anySimulated: boolean;
};

export function summarizeTasks(tasks: AgentTask[]): TaskSummary {
  const running = tasks.filter((t) => t.state === "running").length;
  const queued = tasks.filter((t) => t.state === "queued").length;
  const blocked = tasks.filter((t) => t.state === "blocked").length;
  const done = tasks.filter((t) => t.state === "done").length;
  const active = tasks.filter((t) => t.state !== "done");
  const avgProgress = active.length
    ? Math.round(active.reduce((s, t) => s + t.progress, 0) / active.length)
    : 100;
  return {
    total: tasks.length,
    running,
    queued,
    blocked,
    done,
    avgProgress,
    anySimulated: tasks.some((t) => t.kind === "simulated"),
  };
}

// Short recent-activity log per node (demo). Like tasks, these are illustrative
// until a live runner emits real events; the UI labels them as such.
export const NODE_ACTIVITY: Record<string, ActivityEntry[]> = {
  planner: [
    { at: "2m ago", text: "Drafted completion-pass plan (6 steps)" },
    { at: "11m ago", text: "Codex framed the task in a read-only sandbox" },
  ],
  coder: [
    { at: "1m ago", text: "Edited lib/tasks.ts (+148 lines)" },
    { at: "3m ago", text: "Staged: coder.qwen3-coder-30b.refactor" },
    { at: "6m ago", text: "GitNexus impact scan requested" },
  ],
  critic: [{ at: "5m ago", text: "Queued final review of the diff" }],
  memory: [
    { at: "4m ago", text: "Drafting decision note for the vault" },
    { at: "9m ago", text: "Embedding refresh blocked (gateway dormant)" },
  ],
  summarizer: [{ at: "12m ago", text: "Idle — no summary requested" }],
  orchestrator: [{ at: "—", text: "Dormant — no execution bridge in this build" }],
  gate: [{ at: "live", text: "Watching the staging queue for decisions" }],
};
NODE_ACTIVITY.codex = NODE_ACTIVITY.planner;
NODE_ACTIVITY.claude = NODE_ACTIVITY.coder;
NODE_ACTIVITY.obsidian = NODE_ACTIVITY.memory;
NODE_ACTIVITY.gitnexus = [
  { at: "3m ago", text: "Blast-radius scan running on changed files" },
  { at: "live", text: "Index fresh — 352 symbols, 627 relationships" },
];
NODE_ACTIVITY.ollama = [{ at: "live", text: "qwen3-coder loaded and serving" }];
NODE_ACTIVITY.openclaw = [{ at: "live", text: "Gateway heartbeat OK (sub-states unprobed)" }];
NODE_ACTIVITY.ruflo = NODE_ACTIVITY.orchestrator;
NODE_ACTIVITY.octogent = [{ at: "—", text: "Dashboard built (v0.1.0) but not running" }];

export function activityForNode(id: string): ActivityEntry[] {
  return NODE_ACTIVITY[id] ?? [];
}

const KIND_COPY: Record<TaskKind, { label: string; tone: string }> = {
  live: { label: "live", tone: "var(--green)" },
  mock: { label: "mock · no live runner", tone: "var(--amber)" },
  simulated: { label: "simulated · dormant", tone: "var(--idle)" },
};

export function kindCopy(kind: TaskKind) {
  return KIND_COPY[kind];
}

// Human label per node id, for cross-node views (the /runs timeline).
export const NODE_LABEL: Record<string, string> = {
  planner: "Planner",
  coder: "Coder",
  critic: "Critic",
  memory: "Memory",
  summarizer: "Summarizer",
  orchestrator: "Orchestrator",
  gate: "Approval Gate",
  codex: "Codex",
  claude: "Claude",
  gitnexus: "GitNexus",
  openclaw: "OpenClaw",
  ruflo: "RuFlo",
  octogent: "Octogent",
  ollama: "Ollama",
  obsidian: "Obsidian",
};

export function nodeLabel(id: string): string {
  return NODE_LABEL[id] ?? id;
}

// Every task once (aliased nodes share arrays, so dedupe by task id), tagged
// with its canonical owning node. Used for the /runs cross-node timeline.
export function allTasks(): { node: string; task: AgentTask }[] {
  const seen = new Set<string>();
  const out: { node: string; task: AgentTask }[] = [];
  for (const [node, list] of Object.entries(NODE_TASKS)) {
    for (const task of list) {
      if (seen.has(task.id)) continue;
      seen.add(task.id);
      out.push({ node, task });
    }
  }
  return out;
}

// Timeline order: running → queued → blocked → done.
const STATE_ORDER: Record<TaskState, number> = { running: 0, queued: 1, blocked: 2, done: 3 };

export function timelineTasks(): { node: string; task: AgentTask }[] {
  return allTasks().sort(
    (a, b) =>
      STATE_ORDER[a.task.state] - STATE_ORDER[b.task.state] ||
      b.task.progress - a.task.progress,
  );
}

const STATE_TONE: Record<TaskState, string> = {
  running: "active",
  queued: "warn",
  blocked: "warn",
  done: "good",
};

export function stateTone(state: TaskState): string {
  return STATE_TONE[state];
}
