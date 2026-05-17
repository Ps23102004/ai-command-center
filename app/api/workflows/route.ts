import { NextResponse } from "next/server";
import { activePipelines, recentRuns } from "@/data/mock";
import type { WorkflowsResponse } from "@/lib/types";

// GET /api/workflows — recent GitNexus/Helix runs + active pipelines.
export function GET() {
  const body: WorkflowsResponse = { recentRuns, activePipelines };
  return NextResponse.json(body);
}
