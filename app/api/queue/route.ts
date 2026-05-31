import { NextResponse } from "next/server";
import { appendItem, readQueue, setStatus, sweepForbidden } from "@/lib/queue";
import { createFromApproval } from "@/lib/execution/engine";
import type { StagedStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/queue — list staged instructions (newest first).
export async function GET() {
  const items = await readQueue();
  return NextResponse.json({
    source: "live",
    checkedAt: new Date().toISOString(),
    items,
  });
}

// POST /api/queue — stage ONE instruction. This NEVER executes anything; it
// validates (forbidden-key sweep + verb namespace + length) and appends to a
// local append-only log. See lib/queue.ts for the safety model.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 },
    );
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { ok: false, error: "Body must be an object." },
      { status: 400 },
    );
  }
  const result = await appendItem(body as Record<string, unknown>);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

// PATCH /api/queue — approve/reject a staged item. Approval gates STAGING
// only; KRONOS still does not execute the instruction.
export async function PATCH(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 },
    );
  }
  // Sweep the whole PATCH body too — a status change must never smuggle an
  // exec-shaped key (e.g. { id, status, command }), even though nothing runs it.
  const forbidden = sweepForbidden(body);
  if (forbidden) {
    return NextResponse.json(
      { ok: false, error: `Rejected: payload contains forbidden key "${forbidden}".` },
      { status: 400 },
    );
  }
  const b = body as { id?: unknown; status?: unknown };
  const id = typeof b.id === "string" ? b.id : "";
  const status = typeof b.status === "string" ? (b.status as StagedStatus) : "staged";
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "An item id is required." },
      { status: 400 },
    );
  }
  // Validate the status at the boundary so a bad value is rejected before any
  // filesystem read/write (setStatus enforces the same invariant defensively).
  if (status !== "approved" && status !== "rejected") {
    return NextResponse.json(
      { ok: false, error: "Status must be 'approved' or 'rejected'." },
      { status: 400 },
    );
  }
  const result = await setStatus(id, status);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  // Approving a staged item hands it to the execution engine as a queued
  // execution. This is the ONLY path that creates an execution, so the approval
  // gate stays mandatory. Rejection never creates one.
  let execution = null;
  if (status === "approved") {
    const item = (await readQueue()).find((i) => i.id === id);
    if (item) {
      const created = await createFromApproval(item);
      if (created.ok) execution = created.value;
    }
  }
  return NextResponse.json({ ok: true, execution });
}
