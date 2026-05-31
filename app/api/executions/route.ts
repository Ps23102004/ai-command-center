import { NextResponse } from "next/server";
import { readQueue, sweepForbidden } from "@/lib/queue";
import {
  cancel,
  complete,
  createFromApproval,
  fail,
  list,
  reassign,
  start,
} from "@/lib/execution/engine";
import type { AgentKind } from "@/lib/execution/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/executions — list executions (newest first).
export async function GET() {
  const executions = await list();
  return NextResponse.json({ source: "live", checkedAt: new Date().toISOString(), executions });
}

// POST /api/executions { stagedId, agent? } — create a queued execution from an
// APPROVED staged item. The engine refuses unless the item is approved, so this
// cannot bypass the approval gate.
export async function POST(req: Request) {
  let body: { stagedId?: unknown };
  try {
    body = (await req.json()) as { stagedId?: unknown };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }
  const stagedId = typeof body.stagedId === "string" ? body.stagedId : "";
  if (!stagedId) {
    return NextResponse.json({ ok: false, error: "A stagedId is required." }, { status: 400 });
  }
  const staged = (await readQueue()).find((i) => i.id === stagedId);
  if (!staged) {
    return NextResponse.json({ ok: false, error: "Unknown staged item id." }, { status: 400 });
  }
  const result = await createFromApproval(staged);
  return NextResponse.json(
    result.ok ? { ok: true, execution: result.value } : result,
    { status: result.ok ? 200 : 400 },
  );
}

const VALID_AGENTS: AgentKind[] = ["manual", "claude", "codex", "local-llm"];

// PATCH /api/executions { id, action, logs?, error?, agent? } — guarded lifecycle
// transition. Illegal transitions are rejected here AND in the engine.
export async function PATCH(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }
  // Sweep the whole body — a transition must never smuggle an exec-shaped key.
  const forbidden = sweepForbidden(body);
  if (forbidden) {
    return NextResponse.json(
      { ok: false, error: `Rejected: payload contains forbidden key "${forbidden}".` },
      { status: 400 },
    );
  }
  const b = body as { id?: unknown; action?: unknown; logs?: unknown; error?: unknown; agent?: unknown };
  const id = typeof b.id === "string" ? b.id : "";
  const action = typeof b.action === "string" ? b.action : "";
  if (!id) return NextResponse.json({ ok: false, error: "An execution id is required." }, { status: 400 });

  const input = {
    logs: Array.isArray(b.logs) ? (b.logs as { level: "info" | "ok" | "warn" | "error"; text: string }[]) : undefined,
    error: typeof b.error === "string" ? b.error : undefined,
  };

  let result;
  switch (action) {
    case "start":
      result = await start(id, input);
      break;
    case "complete":
      result = await complete(id, input);
      break;
    case "fail":
      result = await fail(id, input);
      break;
    case "cancel":
      result = await cancel(id, input);
      break;
    case "reassign": {
      const agent = typeof b.agent === "string" ? (b.agent as AgentKind) : "manual";
      if (!VALID_AGENTS.includes(agent)) {
        return NextResponse.json({ ok: false, error: "Invalid agent." }, { status: 400 });
      }
      result = await reassign(id, agent);
      break;
    }
    default:
      return NextResponse.json(
        { ok: false, error: "action must be start | complete | fail | cancel | reassign." },
        { status: 400 },
      );
  }
  return NextResponse.json(
    result.ok ? { ok: true, execution: result.value } : result,
    { status: result.ok ? 200 : 400 },
  );
}
