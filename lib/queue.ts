// Server-only staging queue. Instructions are appended to a JSONL log and
// gated by a human. This module NEVER executes anything — no child process, no
// shell, no eval. It only reads/writes a local append-only file and validates.
//
// SAFETY MODEL (per PulseOS ADR-2026-05-22):
//   - recursive forbidden-key sweep rejects exec-shaped payloads;
//   - verb must be namespaced <role>.<child>.<verb>;
//   - body length is capped;
//   - `sensitive` is DERIVED server-side — the client value is ignored.
import path from "path";
import { promises as fs } from "fs";
import type { StagedItem, StagedStatus } from "@/lib/types";

// Key NAMES that would imply execution, dispatch, or secret handling. If any
// of these appears as a key anywhere in the payload (nested objects/arrays
// included), the instruction is rejected before it is ever written. Note this
// sweeps key names, not free-text values — and it doesn't need to, because
// nothing downstream ever executes a staged item (see module header).
const FORBIDDEN_KEYS = [
  "command",
  "cmd",
  "exec",
  "run",
  "dispatch",
  "spawn",
  "shell",
  "eval",
  "approve",
  "secret",
  "token",
  "password",
  "apikey",
  "api_key",
];

const VERB_RE = /^[a-z]+\.[a-z0-9-]+\.[a-z]+$/; // <role>.<child>.<verb>
const MAX_TITLE = 1000;
const MAX_BODY = 4000; // total serialized request body cap (chars)

const QUEUE_DIR = path.join(process.cwd(), ".pulseos");
const QUEUE_FILE = path.join(QUEUE_DIR, "staged-instructions.jsonl");

// Roles/children whose work touches the outside world or local services —
// staged items for these are flagged sensitive (gated harder in the UI).
const SENSITIVE_CHILDREN = new Set([
  "openclaw",
  "ruflo",
  "octogent",
  "human",
]);

// A key is forbidden if, once lowercased and stripped of separators, it equals
// a forbidden token or a close variant (plural, or *text / *string / *line
// suffixes). This catches `command`, `commands`, `commandText`, `cmd` … while
// avoiding false positives like `runtime` (≠ run/runs/runtext).
function isForbiddenKey(key: string): boolean {
  const k = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  return FORBIDDEN_KEYS.some(
    (t) => k === t || k === `${t}s` || k === `${t}text` || k === `${t}string` || k === `${t}line`,
  );
}

/** Walk every key (nested) and return the first forbidden key, or null. */
export function sweepForbidden(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const v of value) {
      const hit = sweepForbidden(v);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) return key;
      const hit = sweepForbidden(v);
      if (hit) return hit;
    }
  }
  return null;
}

/** Server-derived sensitivity — the client cannot set this. */
export function deriveSensitive(role: string, child: string): boolean {
  return SENSITIVE_CHILDREN.has(role) || SENSITIVE_CHILDREN.has(child);
}

// Honest handoff label: what WOULD happen, by whom — staged only. Matched by
// substring so UI-generated child ids (e.g. "qwen3-coder-30b", "claude-code",
// "deepseek-r1-32b") resolve to the right specific label, not the generic one.
const HANDOFFS: { match: string; label: string }[] = [
  { match: "qwen", label: "Queued to qwen3-coder:30b · staged only — execution bridge not enabled" },
  { match: "claude", label: "Staged for Claude Code — manual execution required" },
  { match: "codex", label: "Staged for Codex review — run manually in terminal" },
  { match: "deepseek", label: "Queued to a local DeepSeek model · staged only — no auto-run" },
  { match: "qwq", label: "Queued to qwq:32b · staged only — no auto-run" },
  { match: "gemma", label: "Queued to a local Gemma model · staged only — no auto-run" },
  { match: "nomic", label: "Staged for nomic-embed-text embedding — manual run required" },
  { match: "obsidian", label: "Staged for Obsidian memory write — manual confirm required" },
  { match: "gitnexus", label: "Staged for GitNexus analysis — run `npx gitnexus analyze`" },
  { match: "openclaw", label: "Staged for OpenClaw gateway — dormant, manual only" },
  { match: "ruflo", label: "Staged for RuFlo swarm — dormant, no execution bridge" },
  { match: "octogent", label: "Staged for Octogent — dormant, no execution bridge" },
  { match: "human", label: "Awaiting human action — staged only" },
];
function handoffLabel(child: string): string {
  const c = child.toLowerCase();
  return HANDOFFS.find((h) => c.includes(h.match))?.label ?? "Staged only — KRONOS does not execute staged work";
}

// Monotonic id without Math.random (keeps things deterministic-ish and avoids
// the random-in-workflow constraints). hrtime is process-local and fine here.
let counter = 0;
function nextId(): string {
  counter += 1;
  return `stg_${process.hrtime.bigint().toString(36)}_${counter}`;
}

/** Read the append-only log; tolerate partial/garbage lines; missing → []. */
export async function readQueue(): Promise<StagedItem[]> {
  let raw: string;
  try {
    raw = await fs.readFile(QUEUE_FILE, "utf8");
  } catch {
    return [];
  }
  const items: StagedItem[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      items.push(JSON.parse(trimmed) as StagedItem);
    } catch {
      /* skip a corrupt line rather than failing the whole read */
    }
  }
  // newest first
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type AppendInput = {
  verb?: unknown;
  title?: unknown;
  // any other client-supplied keys are swept for forbidden content
  [k: string]: unknown;
};

export type AppendResult =
  | { ok: true; item: StagedItem }
  | { ok: false; error: string };

/** Validate and append ONE staged instruction. Never executes. */
export async function appendItem(input: AppendInput): Promise<AppendResult> {
  // Enforce a total body-size cap before doing any deeper work.
  if (JSON.stringify(input ?? {}).length > MAX_BODY) {
    return { ok: false, error: `Rejected: request body exceeds ${MAX_BODY} characters.` };
  }
  const forbidden = sweepForbidden(input);
  if (forbidden) {
    return {
      ok: false,
      error: `Rejected: payload contains forbidden key "${forbidden}". KRONOS stages instructions, it never executes them.`,
    };
  }
  const verb = typeof input.verb === "string" ? input.verb.trim() : "";
  if (!VERB_RE.test(verb)) {
    return {
      ok: false,
      error: "Invalid verb — must be namespaced <role>.<child>.<verb> (lowercase).",
    };
  }
  const [role, child] = verb.split(".");
  const title =
    typeof input.title === "string" ? input.title.slice(0, MAX_TITLE).trim() : "";
  if (!title) return { ok: false, error: "A title is required." };

  const item: StagedItem = {
    id: nextId(),
    verb,
    role,
    child,
    title,
    handoff: handoffLabel(child),
    sensitive: deriveSensitive(role, child),
    status: "staged",
    createdAt: new Date().toISOString(),
  };

  try {
    await fs.mkdir(QUEUE_DIR, { recursive: true });
    await fs.appendFile(QUEUE_FILE, JSON.stringify(item) + "\n", "utf8");
  } catch (e) {
    return { ok: false, error: `Could not write staging log: ${String(e)}` };
  }
  return { ok: true, item };
}

/** Flip a staged item's status. Approval gates STAGING only — no execution. */
export async function setStatus(
  id: string,
  status: StagedStatus,
): Promise<{ ok: boolean; error?: string }> {
  if (status !== "approved" && status !== "rejected") {
    return { ok: false, error: "Status must be 'approved' or 'rejected'." };
  }
  const items = await readQueue();
  const match = items.find((i) => i.id === id);
  if (!match) return { ok: false, error: "Unknown staged item id." };
  match.status = status;
  // rewrite the log (oldest first to preserve original order on disk)
  const ordered = [...items].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  try {
    await fs.writeFile(
      QUEUE_FILE,
      ordered.map((i) => JSON.stringify(i)).join("\n") + "\n",
      "utf8",
    );
  } catch (e) {
    return { ok: false, error: `Could not update staging log: ${String(e)}` };
  }
  return { ok: true };
}
