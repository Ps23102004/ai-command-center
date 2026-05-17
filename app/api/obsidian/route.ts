import { NextResponse } from "next/server";
import { probeObsidian } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/obsidian — live vault scan: note count + most-recent notes.
export async function GET() {
  return NextResponse.json(await probeObsidian());
}
