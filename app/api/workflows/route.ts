import { NextResponse } from "next/server";
import { activePipelines, recentRuns } from "@/data/mock";

export const dynamic = "force-static";

// GET /api/workflows — recent runs + active pipelines. Mock (no live backend).
export function GET() {
  return NextResponse.json({ recentRuns, activePipelines, source: "mock" });
}
