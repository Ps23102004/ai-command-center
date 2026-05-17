import { NextResponse } from "next/server";
import { agents } from "@/data/mock";
import type { AgentsResponse } from "@/lib/types";

// GET /api/agents — status of every AI OS agent.
export function GET() {
  const body: AgentsResponse = { agents };
  return NextResponse.json(body);
}
