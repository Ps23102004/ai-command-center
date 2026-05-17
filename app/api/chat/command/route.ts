import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/chat/command — the dashboard Ask box.
//
// SAFETY: this endpoint is strictly text-in / text-out to the LOCAL Ollama
// runtime. It NEVER executes a shell command, regardless of what the prompt
// or the model output says. Model output is returned as inert text.

const OLLAMA_HOST = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
const MAX_PROMPT = 2000;
const REQUEST_TIMEOUT_MS = 30_000;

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
  const b = body as { prompt?: unknown; model?: unknown };
  const prompt =
    typeof b.prompt === "string" ? b.prompt.slice(0, MAX_PROMPT).trim() : "";
  const model = typeof b.model === "string" ? b.model.trim() : "";

  if (!prompt) {
    return NextResponse.json(
      { ok: false, error: "Prompt is empty." },
      { status: 400 },
    );
  }
  if (!model) {
    return NextResponse.json(
      { ok: false, error: "No model selected." },
      { status: 400 },
    );
  }

  const isEmbedding = /embed|nomic|bge|minilm/i.test(model);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (isEmbedding) {
      const res = await fetch(`${OLLAMA_HOST}/api/embeddings`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, prompt }),
      });
      if (!res.ok) throw new Error(`Ollama responded ${res.status}`);
      const data = (await res.json()) as { embedding?: number[] };
      const dims = data.embedding?.length ?? 0;
      return NextResponse.json({
        ok: true,
        kind: "embedding",
        model,
        result: `Embedding generated — ${dims}-dimension vector.`,
        dims,
      });
    }

    const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false }),
    });
    if (!res.ok) throw new Error(`Ollama responded ${res.status}`);
    const data = (await res.json()) as {
      response?: string;
      eval_count?: number;
      eval_duration?: number;
    };
    const tps =
      data.eval_count && data.eval_duration
        ? Math.round(data.eval_count / (data.eval_duration / 1e9))
        : undefined;
    return NextResponse.json({
      ok: true,
      kind: "chat",
      model,
      result: (data.response ?? "").trim().slice(0, 8000),
      tokensPerSecond: tps,
    });
  } catch (err) {
    const e = err as { name?: string; message?: string };
    const reason =
      e.name === "AbortError"
        ? "request timed out after 30s"
        : (e.message ?? "request failed");
    // Degraded, not a server error — return 200 with ok:false.
    return NextResponse.json({
      ok: false,
      error: `Local LLM unavailable: ${reason}. Is Ollama running on ${OLLAMA_HOST}?`,
    });
  } finally {
    clearTimeout(timer);
  }
}
