import { NextResponse } from "next/server";
import { models } from "@/data/mock";
import type { ModelsResponse } from "@/lib/types";

// GET /api/models — local LLM (Ollama) runtime status.
export function GET() {
  const body: ModelsResponse = { models };
  return NextResponse.json(body);
}
