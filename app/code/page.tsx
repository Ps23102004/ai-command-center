"use client";

import { useEffect, useState } from "react";
import type { GitNexusInfo } from "@/lib/types";
import { relativeTime } from "@/lib/formatters";

// /code — GitNexus code-intelligence. Live: index stats from .gitnexus/meta.json
// (the same probe the cockpit uses). Honest "not indexed" state.
export default function CodePage() {
  const [info, setInfo] = useState<GitNexusInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/gitnexus").then((r) => r.json()).then(setInfo).finally(() => setLoading(false));
  }, []);

  const stats: [string, string | number | undefined][] = [
    ["Repo", info?.repoName],
    ["Nodes", info?.nodes],
    ["Edges", info?.edges],
    ["Clusters", info?.clusters],
    ["Flows", info?.flows],
    ["Last commit", info?.lastCommit],
  ];

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Code Intelligence</h2>
        <p>GitNexus indexes this repo into a call graph for impact analysis — the Coder lobe consults it before edits. Stats are read live from the local index.</p>
      </div>

      <section className="card panel" aria-label="GitNexus index">
        <div className="panel-head">
          <span className="panel-title">GitNexus Index</span>
          <span className="panel-meta">
            <span className={`src-badge ${info?.indexed ? "src-live" : "src-mock"}`}>{info?.indexed ? "LIVE" : "NOT INDEXED"}</span>
          </span>
        </div>

        {loading ? (
          <div className="skeleton" style={{ height: 90 }} aria-hidden />
        ) : !info?.indexed ? (
          <p className="empty-note">
            No GitNexus index found. Build one with <code>npx gitnexus analyze</code>, then reload.
          </p>
        ) : (
          <>
            <dl className="kv-grid">
              {stats.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd className="mono">{v ?? "—"}</dd></div>
              ))}
            </dl>
            <p className="action-hint dim">Indexed {info.indexedAt ? relativeTime(info.indexedAt) : "—"}. Re-index after large changes with <code>npx gitnexus analyze</code>.</p>
          </>
        )}
      </section>
    </div>
  );
}
