import { NextResponse } from "next/server";
import { vault } from "@/data/mock";
import type { VaultResponse } from "@/lib/types";

// GET /api/vault — Obsidian vault / memory index status.
export function GET() {
  const body: VaultResponse = { vault };
  return NextResponse.json(body);
}
