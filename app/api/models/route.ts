import { NextResponse } from "next/server";
import { probeOllama } from "@/lib/probes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/models — live Ollama runtime: installed + loaded models.
export async function GET() {
  return NextResponse.json(await probeOllama());
}
