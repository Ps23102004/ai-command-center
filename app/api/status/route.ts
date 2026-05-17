import { NextResponse } from "next/server";
import { probeSystem } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/status — live host/system metrics (Node `os`).
export function GET() {
  return NextResponse.json({ system: probeSystem() });
}
