"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { type Lobe } from "@/lib/lobes";
import { activityForNode, routeForNode, summarizeTasks, tasksForNode } from "@/lib/tasks";
import { ActionButton } from "./ActionButton";
import { TaskList } from "./TaskList";
import { StageInstruction } from "./StageInstruction";

// Slide-in inspector for a single brain lobe. Reuses the existing .drawer CSS.
// Now a complete node view: name + role, live status, task list with progress,
// recent activity, connected models/tools, a link to the related route, and a
// stage-instruction box that goes through the SAFE queue API (never executes).
//
// Truthfulness rules:
//   - a child model shows "detected" only if it is actually installed in Ollama;
//   - simulated lobes are clearly labelled and offer no execute control;
//   - tasks/activity are demo data tagged mock/simulated (no live runner yet);
//   - the only runnable action is the read-only allowlisted `ollama list`.

const REALITY_COPY: Record<Lobe["reality"], { label: string; tone: string }> = {
  real: { label: "LIVE — backed by a real probe", tone: "var(--green)" },
  simulated: { label: "SIMULATED — built but dormant, no execution bridge", tone: "var(--amber)" },
  gate: { label: "GATE — human checkpoint, nothing auto-runs", tone: "var(--lobe-gate)" },
};

// Honest one-word status per the spec: active / idle / simulated / not connected.
function statusWord(lobe: Lobe, live: boolean): { word: string; tone: string } {
  if (lobe.reality === "simulated") return { word: "simulated", tone: "var(--amber)" };
  if (lobe.reality === "gate") return { word: "idle · human gate", tone: "var(--lobe-gate)" };
  return live
    ? { word: "active", tone: "var(--green)" }
    : { word: "not connected", tone: "var(--idle)" };
}

export function LobeInspector({
  lobe,
  live,
  installedModels,
  onClose,
}: {
  lobe: Lobe;
  live: boolean;
  installedModels: string[];
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; title: string; body: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // is this child model actually installed locally?
  const isDetected = (match?: string) =>
    !!match && installedModels.some((n) => n.includes(match));

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1500);
    } catch {
      setResult({ ok: false, title: "copy failed", body: "Clipboard unavailable." });
    }
  }

  async function listModels() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/actions/run-safe-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "ollama.list" }),
      });
      const d = await res.json();
      setResult(
        d.ok
          ? { ok: true, title: `$ ${d.command}`, body: d.stdout || "(no output)" }
          : { ok: false, title: "command failed", body: d.error || "failed" },
      );
    } catch {
      setResult({ ok: false, title: "error", body: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  const reality = REALITY_COPY[lobe.reality];
  const status = statusWord(lobe, live);
  const hasModels = lobe.children.some((c) => c.kind === "model");
  const tasks = tasksForNode(lobe.id);
  const summary = summarizeTasks(tasks);
  const activity = activityForNode(lobe.id);
  const route = routeForNode(lobe.id);
  const connected = lobe.children.map((c) => c.label);

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${lobe.name} lobe inspector`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <div className="drawer-title-row">
            <div>
              <div className="drawer-title" style={{ color: `var(${lobe.token})` }}>{lobe.name}</div>
              <div className="drawer-role">{lobe.region} · {lobe.id}</div>
            </div>
            <span className="status-pill" style={{ color: status.tone, borderColor: status.tone }}>
              <span className="badge-dot" style={{ background: status.tone }} />
              {status.word}
            </span>
            <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        <div className="drawer-body">
          <p className="drawer-tagline">{lobe.tagline}</p>

          <div className="drawer-section">
            <div className="badge" style={{ color: reality.tone, borderColor: reality.tone }}>
              <span className="badge-dot" style={{ background: reality.tone }} />
              {reality.label}
            </div>
          </div>

          {/* Route link — every node leads somewhere useful */}
          <div className="drawer-section">
            <Link href={route.href} className="btn btn-primary btn-sm route-link" onClick={onClose}>
              {route.label} →
            </Link>
          </div>

          {/* Tasks + progress */}
          <div className="drawer-section">
            <h3 className="drawer-h3">
              Tasks <span className="mini-mock">{summary.anySimulated ? "demo · sim" : "demo · mock"}</span>
            </h3>
            <p className="action-hint dim" style={{ marginTop: 0 }}>
              {summary.running} running · {summary.queued} queued · {summary.blocked} blocked · {summary.done} done — no live task runner yet, so these are illustrative.
            </p>
            <TaskList tasks={tasks} emptyNote="No tasks routed to this lobe." />
          </div>

          {/* Recent activity */}
          {activity.length > 0 && (
            <div className="drawer-section">
              <h3 className="drawer-h3">Recent activity</h3>
              <ul className="event-list compact">
                {activity.map((a, i) => (
                  <li key={i} className="event-row">
                    <time className="event-time mono">{a.at}</time>
                    <span className="event-msg">{a.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Connected models & tools */}
          <div className="drawer-section">
            <h3 className="drawer-h3">Connected · models &amp; tools</h3>
            <ul className="cmd-list">
              {lobe.children.map((c) => {
                const detected = c.kind === "model" ? isDetected(c.match) : null;
                return (
                  <li key={c.label} className="cmd-row">
                    <span className="cmd-info">
                      <span className="cmd-label">
                        {c.label}{" "}
                        <span className="dim" style={{ fontWeight: 400 }}>· {c.kind}{c.hint ? ` · ${c.hint}` : ""}</span>
                      </span>
                    </span>
                    {c.kind === "model" ? (
                      <span className="src-badge" style={{ color: detected ? "var(--green)" : "var(--muted)", background: detected ? "rgba(52,211,153,0.12)" : "rgba(100,116,139,0.14)" }}>
                        {detected ? "● detected" : "not detected"}
                      </span>
                    ) : (
                      <span className="src-badge src-mock">{c.kind}</span>
                    )}
                  </li>
                );
              })}
            </ul>
            {lobe.reality === "simulated" && (
              <p className="drawer-warn">
                ⚠ This lobe is simulated — the models above may be installed, but KRONOS has no execution bridge to run them autonomously. Use the box below to stage work for manual handling.
              </p>
            )}
          </div>

          {/* Stage instruction — goes through the safe queue, never executes */}
          <div className="drawer-section">
            <h3 className="drawer-h3">Stage an instruction</h3>
            <StageInstruction node={lobe.id} childOptions={connected} />
          </div>

          {hasModels && (
            <div className="drawer-section">
              <h3 className="drawer-h3">Honest actions</h3>
              <div className="action-row">
                <ActionButton label="Copy model name" onClick={() => copy(lobe.children.find((c) => c.kind === "model")?.label ?? "")} />
                <ActionButton label="List local models" busy={busy} onClick={listModels} />
              </div>
              <p className="action-hint dim">
                Read-only. The only command run is the allowlisted <code>ollama list</code>. KRONOS never executes staged work from this panel.
              </p>
              {copied && <p className="action-hint" style={{ color: "var(--green)" }}>Copied “{copied}”.</p>}
            </div>
          )}

          {result && (
            <div className={`result-box ${result.ok ? "is-ok" : "is-err"}`}>
              <div className="result-head mono">{result.title}</div>
              <pre className="result-body mono">{result.body}</pre>
            </div>
          )}

          <div className="drawer-section">
            <h3 className="drawer-h3">Status</h3>
            <dl className="kv-grid">
              <div><dt>Reality</dt><dd>{lobe.reality}</dd></div>
              <div><dt>Probe</dt><dd>{lobe.probe ?? "—"}</dd></div>
              <div><dt>Live</dt><dd style={{ color: live ? "var(--green)" : "var(--muted)" }}>{live ? "yes" : "no"}</dd></div>
              <div><dt>Children</dt><dd>{lobe.children.length}</dd></div>
            </dl>
          </div>
        </div>
      </aside>
    </div>
  );
}
