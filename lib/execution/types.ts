// Execution layer types — the real, persisted orchestration state.
//
// SAFETY: nothing in lib/execution ever runs a process. An execution moves
// through its lifecycle because a human (or, later, a connected runner)
// explicitly transitions it. KRONOS only records state, logs, timestamps, and
// ownership. See lib/execution/engine.ts for the persistence + guards.

// The four runtime adapter kinds shipped in Phase 1. Tools (gitnexus, obsidian,
// …) are capability providers, not assignable agents yet, so they map to
// "manual" handoff.
export type AgentKind = "manual" | "claude" | "codex" | "local-llm";

// Honest lifecycle — replaces fake % progress (Req 3). The staging queue owns
// staged→approved/rejected; the engine owns everything from `queued` on.
export type ExecutionStatus =
  | "queued" // approved and waiting for the operator (or a runner) to start it
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type LogLevel = "info" | "ok" | "warn" | "error";
export type LogEntry = { at: string; level: LogLevel; text: string };

// Task Ownership Graph (Req 2). Who created it, who reviewed/approved it, who it
// is assigned to, and who currently holds it as it moves through the lifecycle.
export type Ownership = {
  createdBy: string; // who staged it (the operator, in this single-user build)
  reviewedBy: string | null; // set at approval
  assignedTo: string; // the agent kind/label the work is assigned to
  currentOwner: string; // recomputed on every transition
};

export type Execution = {
  id: string;
  stagedId: string; // links back to the StagedItem it was approved from
  verb: string; // <role>.<child>.<verb>
  role: string;
  child: string;
  title: string;
  agent: AgentKind;
  status: ExecutionStatus;
  ownership: Ownership;
  createdAt: string; // ISO — when approval created the execution
  startedAt?: string;
  endedAt?: string;
  logs: LogEntry[];
  error?: string;
};

export type ExecutionEventType =
  | "task.created"
  | "task.approved"
  | "task.started"
  | "task.completed"
  | "task.failed"
  | "task.cancelled";

export type ExecutionEvent = {
  id: string;
  ts: string;
  type: ExecutionEventType;
  executionId: string;
  agent: AgentKind;
  title: string;
  owner: string; // currentOwner at the moment of the event
  detail?: string;
};

export type ExecutionsResponse = {
  source: "live";
  checkedAt: string;
  executions: Execution[];
};

// UI tone per execution status — maps onto the shared tone classes.
const STATUS_TONE: Record<ExecutionStatus, "good" | "active" | "warn" | "bad" | "idle"> = {
  queued: "warn",
  running: "active",
  completed: "good",
  failed: "bad",
  cancelled: "idle",
};

export function executionTone(status: ExecutionStatus) {
  return STATUS_TONE[status];
}
