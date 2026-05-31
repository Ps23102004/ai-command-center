"use client";

import type { LocalModel, OllamaInfo } from "@/lib/types";

// Live local-model registry. Lists the models ACTUALLY installed in Ollama
// (never hardcoded) and tags each by its PulseOS routing role. If Ollama is
// unreachable, shows an honest empty state with the command to start it.

type Route = { task: string; tone: string };

// Precise classifier (more specific than lib/agents-meta MODEL_ROUTES, so the
// registry doesn't mislabel e.g. qwen3.6 as a coder). Order matters.
function routeFor(name: string): Route {
  const n = name.toLowerCase();
  if (/embed|nomic|bge|minilm/.test(n)) return { task: "Embeddings", tone: "var(--violet)" };
  if (/-coder|coder:|codellama|starcoder/.test(n)) return { task: "Coding", tone: "var(--blue)" };
  if (/deepseek-r1|qwq|-r1\b/.test(n)) return { task: "Reasoning", tone: "var(--lobe-critic)" };
  if (/gemma/.test(n)) return { task: "Summaries", tone: "var(--amber)" };
  return { task: "General", tone: "var(--cyan)" };
}

export function ModelRegistry({
  ollama,
  loading,
}: {
  ollama: OllamaInfo | null;
  loading: boolean;
}) {
  const reachable = ollama?.reachable;
  const models: LocalModel[] = ollama?.installed ?? [];

  return (
    <section className="card panel" aria-label="Local model registry">
      <div className="panel-head">
        <span className="panel-title">Model Registry</span>
        <span className="panel-meta">
          <span className={`src-badge ${reachable ? "src-live" : "src-mock"}`}>
            {reachable ? "LIVE" : "OFFLINE"}
          </span>
          {reachable ? `${models.length} installed · ${ollama?.loadedCount ?? 0} loaded` : "ollama"}
        </span>
      </div>

      {loading && !ollama ? (
        <div className="skeleton" style={{ height: 120 }} aria-hidden />
      ) : !reachable ? (
        <p className="empty-note">
          Ollama not reachable on <code>{ollama?.endpoint ?? "127.0.0.1:11434"}</code>.
          Start it with <code>ollama serve</code>, then pull a model
          (e.g. <code>ollama pull qwen3-coder</code>).
        </p>
      ) : models.length === 0 ? (
        <p className="empty-note">
          Ollama is running but no models are installed. Pull one with
          <code>ollama pull qwen3-coder</code>.
        </p>
      ) : (
        <div className="model-list">
          {models.map((m) => {
            const route = routeFor(m.name);
            return (
              <div className="reg-row" key={m.id}>
                <span className={`reg-name mono${m.loaded ? " reg-loaded" : ""}`} title={m.name}>
                  {m.loaded ? "● " : ""}{m.name}
                </span>
                <span className="reg-task" style={{ ["--tone" as string]: route.tone }}>
                  {route.task}
                </span>
                <span className="reg-size mono">{m.size}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
