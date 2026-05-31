"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { GitNexusInfo } from "@/lib/types";
import { relativeTime } from "@/lib/formatters";
import { tasksForNode } from "@/lib/tasks";
import { TaskList } from "@/components/TaskList";

// /code — GitNexus code-intelligence + the coding agents that consult it.
// Live: index stats from .gitnexus/meta.json (the same probe the cockpit uses).
// Demo: the active coding tasks + impacted files (no live runner yet, tagged).
// Each section links back to the matching cockpit node (`/#coder`, `/#gitnexus`).

// Impacted files for the in-flight coding work — illustrative until a runner
// emits real diffs. Clearly tagged MOCK in the UI.
const IMPACTED_FILES: { path: string; change: string; lines: string }[] = [
  { path: "lib/tasks.ts", change: "added", lines: "+148" },
  { path: "components/LobeInspector.tsx", change: "modified", lines: "+96 −22" },
  { path: "components/StageInstruction.tsx", change: "added", lines: "+92" },
  { path: "app/code/page.tsx", change: "modified", lines: "+70 −12" },
];

const codingAgents = [
  { id: "coder", name: "Coder", role: "qwen3-coder:30b · Claude Code", hash: "/#coder" },
  { id: "gitnexus", name: "GitNexus", role: "Repo graph · impact analysis", hash: "/#gitnexus" },
];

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

  const codeTasks = [...tasksForNode("coder"), ...tasksForNode("gitnexus")];

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Code Intelligence</h2>
        <p>GitNexus indexes this repo into a call graph for impact analysis — the Coder lobe consults it before edits. Index stats are read live; the coding tasks and impacted files are demo until a live runner exists.</p>
        <div className="node-links">
          <Link href="/#coder" className="btn btn-ghost btn-sm">← Coder node</Link>
          <Link href="/#gitnexus" className="btn btn-ghost btn-sm">← GitNexus node</Link>
        </div>
      </div>

      <div className="cockpit">
        <div className="cockpit-main">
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

          <section className="card panel" aria-label="Active code tasks">
            <div className="panel-head">
              <span className="panel-title">Active code tasks</span>
              <span className="panel-meta"><span className="src-badge src-mock">DEMO</span>no live runner</span>
            </div>
            <TaskList tasks={codeTasks} emptyNote="No active coding tasks." />
          </section>

          <section className="card panel" aria-label="Impacted files">
            <div className="panel-head">
              <span className="panel-title">Impacted files</span>
              <span className="panel-meta"><span className="src-badge src-mock">MOCK</span>{IMPACTED_FILES.length} files</span>
            </div>
            <ul className="cmd-list">
              {IMPACTED_FILES.map((f) => (
                <li key={f.path} className="cmd-row">
                  <span className="cmd-info">
                    <span className="cmd-label mono">{f.path}</span>
                    <span className="cmd-code">{f.change}</span>
                  </span>
                  <span className="src-badge mono" style={{ background: "rgba(100,116,139,0.14)" }}>{f.lines}</span>
                </li>
              ))}
            </ul>
            <p className="action-hint dim">A live runner would populate this from the actual diff. Until then it is illustrative.</p>
          </section>
        </div>

        <div className="cockpit-rail">
          <section className="card panel" aria-label="Coding agents">
            <div className="panel-head"><span className="panel-title">Coding agents</span></div>
            <ul className="cmd-list">
              {codingAgents.map((a) => (
                <li key={a.id} className="cmd-row">
                  <span className="cmd-info">
                    <span className="cmd-label">{a.name}</span>
                    <span className="cmd-code" style={{ fontFamily: "var(--font-sans)" }}>{a.role}</span>
                  </span>
                  <Link href={a.hash} className="btn btn-ghost btn-sm">inspect →</Link>
                </li>
              ))}
            </ul>
            <p className="action-hint dim">Opens the matching node in the cockpit brain.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
