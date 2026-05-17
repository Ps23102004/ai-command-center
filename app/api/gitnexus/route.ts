import { NextResponse } from "next/server";
import { probeGitNexus } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/gitnexus — live index status from the project's .gitnexus/meta.json.
export async function GET() {
  return NextResponse.json(await probeGitNexus());
}
