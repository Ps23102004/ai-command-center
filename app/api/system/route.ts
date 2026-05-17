import { NextResponse } from "next/server";
import { system } from "@/data/mock";
import type { SystemResponse } from "@/lib/types";

// GET /api/system — top-level command-center summary metrics.
export function GET() {
  const body: SystemResponse = { system };
  return NextResponse.json(body);
}
