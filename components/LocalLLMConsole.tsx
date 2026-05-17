"use client";

import { useMemo, useState } from "react";
import type { LocalModel, OllamaInfo } from "@/lib/types";
import { MODEL_ROUTES, type ModelRoute } from "@/lib/agents-meta";
import { StatusBadge } from "./StatusBadge";
import { SourceBadge } from "./SourceBadge";

type ConsoleResponse = { ok: boolean; text: string; meta?: string };

function modelForRoute(route: ModelRoute, installed: LocalModel[]): string | null {
  const hit = installed.find((m) =>
    route.match.some((p) => m.name.toLowerCase().includes(p)),
  );
  return hit?.name ?? null;
}

// Interactive local-LLM section: live model list, task routing, an Ask box
// wired to /api/chat/command (text-in / text-out to Ollama, never commands).
export function LocalLLMConsole({
  ollama,
  loading,
}: {
  ollama: OllamaInfo | null;
  loading: boolean;
}) {
  const installed = useMemo(() => ollama?.installed ?? [], [ollama]);
  const [model, setModel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [activeTask, setActiveTask] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<ConsoleResponse | null>(null);

  const defaultModel = useMemo(() => {
    const nonEmbed = installed.find((m) => !/embed|nomic|bge/i.test(m.name));
    return (nonEmbed ?? installed[0])?.name ?? "";
  }, [installed]);
  const effectiveModel = model || defaultModel;
  const unavailable = Boolean(!loading && ollama && !ollama.reachable);
  const disabled = unavailable || loading || installed.length === 0;

  function applyRoute(route: ModelRoute) {
    setActiveTask(route.task);
    setPrompt(route.canned);
    const resolved = modelForRoute(route, installed);
    if (resolved) setModel(resolved);
  }

  async function run() {
    if (!prompt.trim() || !effectiveModel || busy) return;
    setBusy(true);
    setResponse(null);
    try {
      const res = await fetch("/api/chat/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, model: effectiveModel }),
      });
      const data = await res.json();
      if (data.ok) {
        const meta =
          data.kind === "embedding"
            ? `${data.dims} dims`
            : data.tokensPerSecond
              ? `${data.tokensPerSecond} tok/s`
              : undefined;
        setResponse({ ok: true, text: data.result || "(empty response)", meta });
      } else {
        setResponse({ ok: false, text: data.error ?? "Request failed." });
      }
    } catch {
      setResponse({
        ok: false,
        text: "Network error reaching /api/chat/command.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card panel llm-console">
      <div className="panel-head">
        <h2 className="panel-title">Local LLM Console</h2>
        <span className="panel-meta mono">
          <SourceBadge source="live" />{" "}
          {ollama
            ? ollama.reachable
              ? `${installed.length} models · ${ollama.loadedCount} loaded`
              : "Ollama offline"
            : "loading…"}
        </span>
      </div>

      {installed.length > 0 && (
        <ul className="model-list">
          {installed.map((m) => (
            <li key={m.id} className="model-row">
              <span className="mono model-name">{m.name}</span>
              <span className="mono dim model-size">{m.size}</span>
              <span className="mono dim model-params">
                {m.parameterSize ?? "—"}
              </span>
              <StatusBadge status={m.state} />
            </li>
          ))}
        </ul>
      )}

      <div className="route-chips" role="group" aria-label="Model routing">
        {MODEL_ROUTES.map((r) => (
          <button
            key={r.task}
            type="button"
            className={`chip-btn${activeTask === r.task ? " is-active" : ""}`}
            onClick={() => applyRoute(r)}
            disabled={disabled}
          >
            <span>{r.task}</span>
            <span className="chip-hint mono">{r.hint}</span>
          </button>
        ))}
      </div>

      <div className="ask-box">
        <div className="ask-row">
          <label className="ask-label" htmlFor="llm-model">
            Model
          </label>
          <select
            id="llm-model"
            value={effectiveModel}
            onChange={(e) => setModel(e.target.value)}
            disabled={disabled}
          >
            {installed.length === 0 && <option value="">no models</option>}
            {installed.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
                {m.loaded ? " · loaded" : ""}
              </option>
            ))}
          </select>
        </div>
        <textarea
          className="ask-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask the local model — pick a task chip above, or type your own. Text only."
          rows={3}
          maxLength={2000}
          disabled={disabled}
        />
        <div className="ask-actions">
          <span className="ask-note dim mono">
            text-in / text-out · routed to Ollama · no commands executed
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={run}
            disabled={busy || disabled || !prompt.trim() || !effectiveModel}
          >
            {busy ? "running…" : "Run prompt"}
          </button>
        </div>
      </div>

      {unavailable && (
        <p className="empty-note">
          Ollama is not running on {ollama?.endpoint}. Start it with{" "}
          <code>ollama serve</code>, then reload.
        </p>
      )}
      {response && (
        <div className={`llm-response ${response.ok ? "is-ok" : "is-err"}`}>
          <div className="llm-response-head mono">
            {response.ok ? "response" : "error"}
            {response.meta ? ` · ${response.meta}` : ""}
          </div>
          <pre className="llm-response-body">{response.text}</pre>
        </div>
      )}
    </section>
  );
}
