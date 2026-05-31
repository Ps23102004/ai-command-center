import { NextResponse } from "next/server";
import { buildRegistry } from "@/lib/registry/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/registry — the live capability registry. Powers the System and
// Settings pages. Every status here is the result of a real probe.
export async function GET() {
  // Force a fresh probe so this endpoint (and the Settings/System "Re-check")
  // always reflects current truth, never a cached snapshot.
  const providers = await buildRegistry(true);
  return NextResponse.json({
    source: "live",
    checkedAt: new Date().toISOString(),
    providers,
  });
}
