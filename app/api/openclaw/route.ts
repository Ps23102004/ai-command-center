import { NextResponse } from "next/server";
import { probeOpenClaw } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/openclaw — live loopback reachability check on the gateway port.
export async function GET() {
  return NextResponse.json(await probeOpenClaw());
}
