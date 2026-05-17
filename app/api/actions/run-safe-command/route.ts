import { NextResponse } from "next/server";
import { runSafeCommand, SAFE_COMMANDS } from "@/lib/safe-commands";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — expose the allowlist so the UI knows exactly what is runnable.
export function GET() {
  return NextResponse.json({
    commands: Object.values(SAFE_COMMANDS).map((c) => ({
      id: c.id,
      label: c.label,
      description: c.description,
      command: `${c.bin} ${c.args.join(" ")}`,
    })),
  });
}

// POST — run ONE allowlisted command by id. The client cannot supply a binary,
// arguments, or a shell string; an unknown id is rejected without executing.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body." },
      { status: 400 },
    );
  }
  const id =
    body && typeof (body as { id?: unknown }).id === "string"
      ? (body as { id: string }).id
      : "";
  const result = await runSafeCommand(id);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
