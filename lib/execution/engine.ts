// Execution engine — server-only. Owns the persisted execution records and is
// the ONLY module that mutates them. It records state, logs, timestamps, and
// ownership; it NEVER spawns a process (no child_process / exec / spawn / shell
// / eval anywhere in lib/execution — enforced by the QA architecture grep).
//
// Two guarantees enforced here:
//   1. Approval gate is mandatory — an execution can only be created from a
//      StagedItem whose status is "approved".
//   2. Every lifecycle transition is guarded by the pure state machine; an
//      illegal jump is rejected (the API guards too, so it is rejected twice).
import path from "path";
import { promises as fs } from "fs";
import { sweepForbidden } from "@/lib/queue";
import type { StagedItem } from "@/lib/types";
import type {
  AgentKind,
  Execution,
  ExecutionEvent,
  ExecutionEventType,
  ExecutionStatus,
  LogEntry,
  Ownership,
} from "@/lib/execution/types";
import { canTransition, isTerminal, nextOwner } from "@/lib/execution/state-machine";
import { adapterFor, deriveAgent } from "@/lib/execution/adapters";
import { nextEventId, publish } from "@/lib/execution/events-bus";

const EXEC_DIR = path.join(process.cwd(), ".pulseos");
const EXEC_FILE = path.join(EXEC_DIR, "executions.jsonl");
const OPERATOR = "operator"; // single-user build: the human at the cockpit

const nowIso = () => new Date().toISOString();

let counter = 0;
function nextId(): string {
  counter += 1;
  return `exec_${process.hrtime.bigint().toString(36)}_${counter}`;
}

export type EngineResult<T> = { ok: true; value: T } | { ok: false; error: string };

// ---- persistence ----------------------------------------------------------

export async function list(): Promise<Execution[]> {
  let raw: string;
  try {
    raw = await fs.readFile(EXEC_FILE, "utf8");
  } catch {
    return [];
  }
  const items: Execution[] = [];
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try {
      items.push(JSON.parse(t) as Execution);
    } catch {
      /* skip corrupt line rather than failing the whole read */
    }
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); // newest first
}

export async function get(id: string): Promise<Execution | undefined> {
  return (await list()).find((e) => e.id === id);
}

// Rewrite the whole log oldest-first (preserves on-disk order). Executions are
// few; a rewrite is simpler and safer than in-place patching.
async function persist(all: Execution[]): Promise<void> {
  const ordered = [...all].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  await fs.mkdir(EXEC_DIR, { recursive: true });
  await fs.writeFile(EXEC_FILE, ordered.map((e) => JSON.stringify(e)).join("\n") + "\n", "utf8");
}

async function emit(type: ExecutionEventType, exec: Execution, detail?: string): Promise<void> {
  const event: ExecutionEvent = {
    id: nextEventId(),
    ts: nowIso(),
    type,
    executionId: exec.id,
    agent: exec.agent,
    title: exec.title,
    owner: exec.ownership.currentOwner,
    detail,
  };
  await publish(event);
}

// ---- create from an approved staged item ----------------------------------

/**
 * Create a queued execution from an APPROVED staged item. Refuses otherwise —
 * this is the mandatory approval gate. Idempotent: a second call for the same
 * stagedId returns the existing execution instead of duplicating it.
 */
export async function createFromApproval(staged: StagedItem): Promise<EngineResult<Execution>> {
  if (staged.status !== "approved") {
    return { ok: false, error: "Refused: only an approved staged item can become an execution." };
  }
  const all = await list();
  const existing = all.find((e) => e.stagedId === staged.id);
  if (existing) return { ok: true, value: existing };

  const agent: AgentKind = deriveAgent(staged.child);
  const assignedTo = adapterFor(agent).label;
  const ownership: Ownership = {
    createdBy: OPERATOR,
    reviewedBy: OPERATOR, // approval in this build is operator-driven
    assignedTo,
    currentOwner: OPERATOR,
  };
  const exec: Execution = {
    id: nextId(),
    stagedId: staged.id,
    verb: staged.verb,
    role: staged.role,
    child: staged.child,
    title: staged.title,
    agent,
    status: "queued",
    ownership,
    createdAt: nowIso(),
    logs: [],
  };
  exec.logs.push({
    at: nowIso(),
    level: "info",
    text: `Approved and queued for ${assignedTo}. ${adapterFor(agent).handoff(exec)}`,
  });

  all.push(exec);
  await persist(all);
  await emit("task.created", exec, `Created from staged ${staged.verb}`);
  await emit("task.approved", exec, `Approved by ${OPERATOR}`);
  return { ok: true, value: exec };
}

// ---- transitions ----------------------------------------------------------

// Operator-supplied logs arrive without a timestamp; the engine stamps `at`
// itself, so callers only provide level + text.
type TransitionInput = { logs?: Pick<LogEntry, "level" | "text">[]; error?: string; note?: string };

const ACTION_EVENT: Record<Exclude<ExecutionStatus, "queued">, ExecutionEventType> = {
  running: "task.started",
  completed: "task.completed",
  failed: "task.failed",
  cancelled: "task.cancelled",
};

async function transition(
  id: string,
  to: Exclude<ExecutionStatus, "queued">,
  input: TransitionInput = {},
): Promise<EngineResult<Execution>> {
  // Defensive forbidden-key sweep on any operator-supplied payload.
  const forbidden = sweepForbidden(input);
  if (forbidden) {
    return { ok: false, error: `Rejected: payload contains forbidden key "${forbidden}".` };
  }

  const all = await list();
  const exec = all.find((e) => e.id === id);
  if (!exec) return { ok: false, error: "Unknown execution id." };
  if (isTerminal(exec.status)) {
    return { ok: false, error: `Execution is already ${exec.status} — no further transitions.` };
  }
  if (!canTransition(exec.status, to)) {
    return { ok: false, error: `Illegal transition ${exec.status} → ${to}.` };
  }

  // Honesty gate for `start`: a non-manual agent must be actually reachable.
  if (to === "running") {
    const adapter = adapterFor(exec.agent);
    const avail = await adapter.availability();
    if (!avail.usable) {
      return {
        ok: false,
        error: `Cannot start: ${adapter.label} is ${avail.status} (${avail.detail}). Reassign to Manual or connect it.`,
      };
    }
    exec.startedAt = nowIso();
  }
  if (to === "completed" || to === "failed" || to === "cancelled") {
    exec.endedAt = nowIso();
  }
  if (to === "failed" && typeof input.error === "string") {
    exec.error = input.error.slice(0, 2000);
  }

  // Append any operator-supplied log lines (sanitised shape, capped).
  if (Array.isArray(input.logs)) {
    for (const l of input.logs.slice(0, 50)) {
      exec.logs.push({
        at: nowIso(),
        level: (["info", "ok", "warn", "error"] as const).includes(l.level) ? l.level : "info",
        text: String(l.text ?? "").slice(0, 2000),
      });
    }
  }
  exec.logs.push({ at: nowIso(), level: to === "failed" ? "error" : "info", text: `→ ${to}${input.note ? ` · ${input.note}` : ""}` });

  exec.status = to;
  exec.ownership.currentOwner = nextOwner(to, exec.ownership);

  await persist(all);
  await emit(ACTION_EVENT[to], exec, input.note);
  return { ok: true, value: exec };
}

export const start = (id: string, input?: TransitionInput) => transition(id, "running", input);
export const complete = (id: string, input?: TransitionInput) => transition(id, "completed", input);
export const fail = (id: string, input?: TransitionInput) => transition(id, "failed", input);
export const cancel = (id: string, input?: TransitionInput) => transition(id, "cancelled", input);

/** Reassign a queued execution to a different agent (e.g. fall back to Manual). */
export async function reassign(id: string, agent: AgentKind): Promise<EngineResult<Execution>> {
  const all = await list();
  const exec = all.find((e) => e.id === id);
  if (!exec) return { ok: false, error: "Unknown execution id." };
  if (exec.status !== "queued") {
    return { ok: false, error: "Only a queued execution can be reassigned." };
  }
  exec.agent = agent;
  exec.ownership.assignedTo = adapterFor(agent).label;
  exec.logs.push({ at: nowIso(), level: "info", text: `Reassigned to ${exec.ownership.assignedTo}.` });
  await persist(all);
  return { ok: true, value: exec };
}
