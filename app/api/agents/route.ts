import { NextResponse } from "next/server";
import { buildAgents } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/agents — all 8 AI OS agents; live status where probeable.
export async function GET() {
  return NextResponse.json({ agents: await buildAgents() });
}
