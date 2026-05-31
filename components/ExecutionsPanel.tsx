"use client";

import { useCallback, useEffect, useState } from "react";
import type { Execution, ExecutionStatus } from "@/lib/execution/types";
import { relativeTime } from "@/lib/formatters";
import { ActionButton } from "./ActionButton";

// LIVE executions on /runs. These are REAL, persisted records driven by the
// approval queue — not mock. The operator drives the lifecycle (Start / Complete
// / Fail / Cancel); KRONOS never auto-runs anything. Reuses existing card/chip
// classes — no layout redesign.

const POLL_MS = 5000;

export function ExecutionsPanel() {
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openLogs, setOpenLogs] = useState<Set<string>>(new Set());
  const [actionErr, setActionErr] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/executions", { cache: "no-store" });
      const d = await res.json();
      setExecutions(d.executions ?? []);
    } catch {
      /* keep previous */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  async function act(id: string, action: string, agent?: string) {
    setBusyId(id);
    setActionErr((m) => ({ ...m, [id]: "" }));
    try {
      const res = await fetch("/api/executions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, agent }),
      });
      const d = await res.json();
      if (!d.ok) setActionErr((m) => ({ ...m, [id]: d.error ?? "Action failed." }));
      await load();
    } catch {
      setActionErr((m) => ({ ...m, [id]: "Network error." }));
    } finally {
      setBusyId(null);
    }
  }

  function toggleLogs(id: string) {
    setOpenLogs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const active = executions.filter((e) => e.status === "queued" || e.status === "running").length;

  return (
    <section className="card panel" aria-label="Live executions">
      <div className="panel-head">
        <span className="panel-title">Executions</span>
        <span className="panel-meta">
          <span className="src-badge src-live">LIVE</span>
          {active} active · {executions.length} total
        </span>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 80 }} aria-hidden />
      ) : executions.length === 0 ? (
        <p className="empty-note">
          No executions yet. Approve a staged instruction in the queue → and it
          appears here as a real, owner-tracked task. KRONOS records the lifecycle;
          it never auto-runs.
        </p>
      ) : (
        <ul className="exec-list">
          {executions.map((e) => (
            <li key={e.id} className="exec-row">
              <div className="exec-top">
                <span className="exec-verb mono">{e.verb}</span>
                <span className={`task-state qs-${e.status}`}>{e.status}</span>
              </div>
              <div className="exec-title">{e.title}</div>

              {/* Task ownership graph */}
              <div className="own-graph mono dim" aria-label="Task ownership">
                <span className="own-step">created · <strong>{e.ownership.createdBy}</strong></span>
                <span className="own-arrow">→</span>
                <span className="own-step">reviewed · <strong>{e.ownership.reviewedBy ?? "—"}</strong></span>
                <span className="own-arrow">→</span>
                <span className="own-step">assigned · <strong>{e.ownership.assignedTo}</strong></span>
                <span className="own-arrow">→</span>
                <span className="own-step own-now">owner now · <strong>{e.ownership.currentOwner}</strong></span>
              </div>

              <div className="exec-foot mono dim">
                <span>⛓ {e.agent}</span>
                {e.startedAt && <span>· started {relativeTime(e.startedAt)}</span>}
                {e.endedAt && <span>· ended {relativeTime(e.endedAt)}</span>}
                <button className="link-btn" onClick={() => toggleLogs(e.id)}>
                  {openLogs.has(e.id) ? "hide logs" : `logs (${e.logs.length})`}
                </button>
              </div>

              {openLogs.has(e.id) && (
                <ul className="exec-logs mono">
                  {e.logs.map((l, i) => (
                    <li key={i} className={`exec-log lvl-${l.level}`}>
                      <span className="dim">{relativeTime(l.at)}</span> {l.text}
                    </li>
                  ))}
                  {e.error && <li className="exec-log lvl-error">error: {e.error}</li>}
                </ul>
              )}

              {actionErr[e.id] && (
                <p className="action-hint" style={{ color: "var(--red)" }}>{actionErr[e.id]}</p>
              )}

              <Controls
                status={e.status}
                agent={e.agent}
                busy={busyId === e.id}
                onStart={() => act(e.id, "start")}
                onComplete={() => act(e.id, "complete")}
                onFail={() => act(e.id, "fail")}
                onCancel={() => act(e.id, "cancel")}
                onReassignManual={() => act(e.id, "reassign", "manual")}
              />
            </li>
          ))}
        </ul>
      )}

      <p className="gate-caption">
        Executions are real and persist. KRONOS records the lifecycle and logs —
        it <strong>never spawns a process</strong>. A non-Manual agent can only
        start when the capability registry reports it reachable.
      </p>
    </section>
  );
}

function Controls({
  status,
  agent,
  busy,
  onStart,
  onComplete,
  onFail,
  onCancel,
  onReassignManual,
}: {
  status: ExecutionStatus;
  agent: string;
  busy: boolean;
  onStart: () => void;
  onComplete: () => void;
  onFail: () => void;
  onCancel: () => void;
  onReassignManual: () => void;
}) {
  if (status === "queued") {
    return (
      <div className="queue-actions">
        <ActionButton label="Start" tone="primary" busy={busy} onClick={onStart} />
        {agent !== "manual" && (
          <ActionButton label="Reassign → Manual" tone="default" busy={busy} onClick={onReassignManual} />
        )}
        <ActionButton label="Cancel" tone="danger" busy={busy} onClick={onCancel} />
      </div>
    );
  }
  if (status === "running") {
    return (
      <div className="queue-actions">
        <ActionButton label="Complete" tone="primary" busy={busy} onClick={onComplete} />
        <ActionButton label="Fail" tone="danger" busy={busy} onClick={onFail} />
        <ActionButton label="Cancel" tone="default" busy={busy} onClick={onCancel} />
      </div>
    );
  }
  return null; // terminal — no controls
}
