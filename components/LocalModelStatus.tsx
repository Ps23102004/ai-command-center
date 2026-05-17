import type { LocalModel } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

function formatCtx(tokens: number): string {
  return tokens >= 1000 ? `${Math.round(tokens / 1000)}K` : `${tokens}`;
}

// Ollama local-model runtime table.
export function LocalModelStatus({ models }: { models: LocalModel[] }) {
  const loaded = models.filter((m) => m.state === "loaded").length;
  return (
    <section className="card panel">
      <div className="panel-head">
        <h2 className="panel-title">Local Models</h2>
        <span className="panel-meta mono">
          {loaded}/{models.length} loaded · Ollama
        </span>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th>Model</th>
            <th>Size</th>
            <th>State</th>
            <th className="num">tok/s</th>
            <th className="num">ctx</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <tr key={m.id}>
              <td className="mono">{m.name}</td>
              <td className="mono dim">{m.size}</td>
              <td>
                <StatusBadge status={m.state} />
              </td>
              <td className="num mono">{m.tokensPerSecond || "—"}</td>
              <td className="num mono dim">{formatCtx(m.contextWindow)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
