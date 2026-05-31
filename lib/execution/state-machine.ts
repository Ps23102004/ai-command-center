// Pure execution state machine + ownership transitions. No I/O, no imports of
// server-only modules — so it is trivially testable and safe to reason about in
// isolation. The engine is the only caller; the API and engine both guard on
// canTransition so an illegal jump is rejected at two layers.
import type { ExecutionStatus, Ownership } from "@/lib/execution/types";

// Legal lifecycle edges. Everything not listed here is rejected.
const EDGES: Record<ExecutionStatus, ExecutionStatus[]> = {
  queued: ["running", "cancelled"],
  running: ["completed", "failed", "cancelled"],
  completed: [], // terminal
  failed: [], // terminal
  cancelled: [], // terminal
};

export function canTransition(from: ExecutionStatus, to: ExecutionStatus): boolean {
  return EDGES[from]?.includes(to) ?? false;
}

export function isTerminal(status: ExecutionStatus): boolean {
  return EDGES[status]?.length === 0;
}

// Map the lifecycle "action" the API exposes onto the target status.
export const ACTION_TO_STATUS: Record<string, ExecutionStatus> = {
  start: "running",
  complete: "completed",
  fail: "failed",
  cancel: "cancelled",
};

// Recompute who currently holds the task as it moves. The work is handed from
// the creator (while queued) to the assignee (while running) and back to the
// reviewer/human on a terminal state (so a human verifies the result).
export function nextOwner(status: ExecutionStatus, ownership: Ownership): string {
  switch (status) {
    case "queued":
      return ownership.createdBy;
    case "running":
      return ownership.assignedTo;
    case "completed":
    case "failed":
      return ownership.reviewedBy ?? ownership.createdBy;
    case "cancelled":
      return ownership.createdBy;
    default:
      return ownership.currentOwner;
  }
}
