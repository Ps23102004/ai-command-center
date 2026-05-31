"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  Agent,
  DashEvent,
  GitNexusInfo,
  ObsidianInfo,
  OllamaInfo,
  OpenClawInfo,
} from "@/lib/types";
import { AGENT_META, type AgentAction } from "@/lib/agents-meta";
import { claudeWorkflow } from "@/data/mock";
import { activityForNode, routeForNode, summarizeTasks, tasksForNode } from "@/lib/tasks";
import { relativeTime } from "@/lib/formatters";
import { StatusBadge } from "./StatusBadge";
import { SourceBadge } from "./SourceBadge";
import { ActionButton } from "./ActionButton";
import { TaskList } from "./TaskList";
import { StageInstruction } from "./StageInstruction";

export type DrawerData = {
  ollama: OllamaInfo | null;
  gitnexus: GitNexusInfo | null;
  openclaw: OpenClawInfo | null;
  obsidian: ObsidianInfo | null;
};

type ActionResult = { ok: boolean; title: string; body: string };

const OPEN_URL_ALLOWLIST = ["http://localhost", "http://127.0.0.1", "obsidian://"];

// Slide-in detail panel for a single agent/tool.
export function AgentDrawer({
  agent,
  data,
  events,
  onClose,
}: {
  agent: Agent;
  data: DrawerData;
  events: DashEvent[];
  onClose: () => void;
}) {
  const meta = AGENT_META[agent.id];
  const tasks = tasksForNode(agent.id);
  const summary = summarizeTasks(tasks);
  const drawerActivity = activityForNode(agent.id);
  const route = routeForNode(agent.id);
  const stageChildren = meta && meta.connectedServices.length > 0 ? meta.connectedServices : [agent.name];
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied((c) => (c === value ? null : c)), 1500);
    } catch {
      setResult({ ok: false, title: "copy failed", body: "Clipboard unavailable." });
    }
  }

  function openUrl(url: string) {
    if (OPEN_URL_ALLOWLIST.some((p) => url.startsWith(p))) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      setResult({ ok: false, title: "blocked", body: `URL not allowed: ${url}` });
    }
  }

  async function runSafe(commandId: string) {
    setBusyKey(commandId);
    setResult(null);
    try {
      const res = await fetch("/api/actions/run-safe-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: commandId }),
      });
      const d = await res.json();
      setResult(
        d.ok
          ? { ok: true, title: `$ ${d.command}`, body: d.stdout || "(no output)" }
          : {
              ok: false,
              title: "command failed",
              body: d.error || d.stdout || "failed",
            },
      );
    } catch {
      setResult({ ok: false, title: "error", body: "Network error." });
    } finally {
      setBusyKey(null);
    }
  }

  async function chatTest() {
    const installed = data.ollama?.installed ?? [];
    const model =
      installed.find((m) => m.loaded && !/embed|nomic|bge/i.test(m.name)) ??
      installed.find((m) => !/embed|nomic|bge/i.test(m.name)) ??
      installed[0];
    if (!model) {
      setResult({
        ok: false,
        title: "no model",
        body: "No Ollama model available. Is Ollama running?",
      });
      return;
    }
    setBusyKey("chat-test");
    setResult(null);
    try {
      const res = await fetch("/api/chat/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model.name,
          prompt: 'Reply with exactly this text: "AI Command Center online."',
        }),
      });
      const d = await res.json();
      setResult(
        d.ok
          ? { ok: true, title: `response · ${model.name}`, body: d.result }
          : { ok: false, title: "error", body: d.error },
      );
    } catch {
      setResult({ ok: false, title: "error", body: "Network error." });
    } finally {
      setBusyKey(null);
    }
  }

  function actionKey(a: AgentAction): string {
    if (a.kind === "run-safe") return a.commandId;
    if (a.kind === "chat-test") return "chat-test";
    return a.label;
  }

  function runAction(a: AgentAction) {
    if (a.kind === "copy") return copy(a.value);
    if (a.kind === "open") return openUrl(a.url);
    if (a.kind === "run-safe") return runSafe(a.commandId);
    return chatTest();
  }

  const agentEvents = events.filter((e) => e.source === agent.id).slice(0, 6);

  return (
    <div
      className="drawer-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`${agent.name} details`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <div>
            <div className="drawer-title-row">
              <h2 className="drawer-title">{agent.name}</h2>
              <StatusBadge status={agent.status} />
              <SourceBadge source={agent.source} />
            </div>
            <p className="drawer-role">{agent.role}</p>
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="drawer-body">
          <p className="drawer-tagline">{meta?.tagline ?? agent.description}</p>

          {/* Related route — every agent leads somewhere useful */}
          <section className="drawer-section">
            <Link href={route.href} className="btn btn-primary btn-sm route-link" onClick={onClose}>
              {route.label} →
            </Link>
          </section>

          {/* Current tasks + progress */}
          <section className="drawer-section">
            <h3 className="drawer-h3">
              Tasks <span className="mini-mock">{summary.anySimulated ? "demo · sim" : "demo · mock"}</span>
            </h3>
            <p className="action-hint dim" style={{ marginTop: 0 }}>
              {summary.running} running · {summary.queued} queued · {summary.blocked} blocked · {summary.done} done — no live task runner yet, so these are illustrative.
            </p>
            <TaskList tasks={tasks} emptyNote="No tasks routed to this agent." />
          </section>

          {/* Stage an instruction — safe queue, never executes */}
          <section className="drawer-section">
            <h3 className="drawer-h3">Stage an instruction</h3>
            <StageInstruction node={agent.id} childOptions={stageChildren} />
          </section>

          {/* Diagnostics */}
          <section className="drawer-section">
            <h3 className="drawer-h3">Full status</h3>
            <dl className="kv-grid">
              <div>
                <dt>Status</dt>
                <dd>{agent.status}</dd>
              </div>
              <div>
                <dt>Health</dt>
                <dd className="mono">{agent.health}%</dd>
              </div>
              <div>
                <dt>Latency</dt>
                <dd className="mono">
                  {agent.status === "offline" ? "—" : `${agent.latencyMs} ms`}
                </dd>
              </div>
              <div>
                <dt>Tasks today</dt>
                <dd className="mono">{agent.tasksToday}</dd>
              </div>
              <div>
                <dt>Last checked</dt>
                <dd className="mono">{relativeTime(agent.checkedAt)}</dd>
              </div>
              <div>
                <dt>Data source</dt>
                <dd>{agent.source}</dd>
              </div>
            </dl>
            {agent.error && <p className="drawer-warn">⚠ {agent.error}</p>}
          </section>

          {/* Connected services */}
          {meta && meta.connectedServices.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-h3">Connected services</h3>
              <ul className="chip-list">
                {meta.connectedServices.map((s) => (
                  <li key={s} className="chip">
                    {s}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Agent-specific live detail */}
          <LiveDetail agent={agent} data={data} />

          {/* Event log — live SSE events for this agent, falling back to the
              node's recent-activity log (demo) when no live events exist. */}
          <section className="drawer-section">
            <h3 className="drawer-h3">
              Recent activity
              {agentEvents.length === 0 && drawerActivity.length > 0 && (
                <span className="mini-mock">demo</span>
              )}
            </h3>
            {agentEvents.length > 0 ? (
              <ul className="event-list compact">
                {agentEvents.map((e) => (
                  <li key={e.id} className="event-row">
                    <time className="event-time mono">{relativeTime(e.ts)}</time>
                    <span className="event-msg">{e.message}</span>
                  </li>
                ))}
              </ul>
            ) : drawerActivity.length > 0 ? (
              <ul className="event-list compact">
                {drawerActivity.map((a, i) => (
                  <li key={i} className="event-row">
                    <time className="event-time mono">{a.at}</time>
                    <span className="event-msg">{a.text}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">No recent activity for this agent.</p>
            )}
          </section>

          {/* Actions */}
          {meta && meta.actions.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-h3">Actions</h3>
              <div className="action-row">
                {meta.actions.map((a) => {
                  const key = actionKey(a);
                  const isCopy = a.kind === "copy";
                  const wasCopied = isCopy && copied === a.value;
                  return (
                    <ActionButton
                      key={`${a.kind}-${a.label}`}
                      label={wasCopied ? "copied ✓" : a.label}
                      tone={a.kind === "chat-test" ? "primary" : "default"}
                      confirm={a.kind === "run-safe"}
                      busy={busyKey === key}
                      onClick={() => runAction(a)}
                    />
                  );
                })}
              </div>
              <p className="action-hint dim">
                Commands run only from a fixed read-only allowlist · destructive
                actions are not exposed.
              </p>
            </section>
          )}

          {/* Action result */}
          {result && (
            <section className="drawer-section">
              <div className={`result-box ${result.ok ? "is-ok" : "is-err"}`}>
                <div className="result-head mono">{result.title}</div>
                <pre className="result-body">{result.body}</pre>
              </div>
            </section>
          )}

          {/* Commands / links */}
          {meta && meta.commands.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-h3">Commands</h3>
              <ul className="cmd-list">
                {meta.commands.map((c) => (
                  <li key={c.label} className="cmd-row">
                    <div className="cmd-info">
                      <span className="cmd-label">{c.label}</span>
                      <code className="cmd-code">{c.command}</code>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => copy(c.command)}
                    >
                      {copied === c.command ? "copied ✓" : "copy"}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Notes */}
          {meta?.notes && meta.notes.length > 0 && (
            <section className="drawer-section">
              <p className="drawer-note dim">{meta.notes.join(" ")}</p>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

// ---- agent-specific live panels ------------------------------------------

function LiveDetail({ agent, data }: { agent: Agent; data: DrawerData }) {
  if (agent.id === "claude") {
    return (
      <section className="drawer-section">
        <h3 className="drawer-h3">
          Active workflow <span className="mini-mock">mock</span>
        </h3>
        <dl className="kv-grid">
          <div className="kv-wide">
            <dt>Workflow</dt>
            <dd>{claudeWorkflow.active}</dd>
          </div>
          <div className="kv-wide">
            <dt>Current stage</dt>
            <dd>{claudeWorkflow.stage}</dd>
          </div>
          <div>
            <dt>Progress</dt>
            <dd className="mono">
              {claudeWorkflow.stepsDone}/{claudeWorkflow.stepsTotal} steps
            </dd>
          </div>
          <div>
            <dt>Started</dt>
            <dd className="mono">{relativeTime(claudeWorkflow.startedAt)}</dd>
          </div>
        </dl>
      </section>
    );
  }

  if (agent.id === "gitnexus" && data.gitnexus) {
    const g = data.gitnexus;
    return (
      <section className="drawer-section">
        <h3 className="drawer-h3">
          Index <SourceBadge source="live" />
        </h3>
        {g.indexed ? (
          <dl className="kv-grid">
            <div>
              <dt>Repo</dt>
              <dd className="mono">{g.repoName}</dd>
            </div>
            <div>
              <dt>Nodes</dt>
              <dd className="mono">{g.nodes}</dd>
            </div>
            <div>
              <dt>Edges</dt>
              <dd className="mono">{g.edges}</dd>
            </div>
            <div>
              <dt>Clusters</dt>
              <dd className="mono">{g.clusters}</dd>
            </div>
            <div>
              <dt>Flows</dt>
              <dd className="mono">{g.flows}</dd>
            </div>
            <div>
              <dt>Last commit</dt>
              <dd className="mono">{g.lastCommit}</dd>
            </div>
          </dl>
        ) : (
          <p className="empty-note">{g.error}</p>
        )}
      </section>
    );
  }

  if (agent.id === "openclaw" && data.openclaw) {
    const o = data.openclaw;
    return (
      <section className="drawer-section">
        <h3 className="drawer-h3">
          Gateway <SourceBadge source="live" />
        </h3>
        <dl className="kv-grid">
          <div>
            <dt>Gateway</dt>
            <dd>{o.gatewayUp ? "up" : "down"}</dd>
          </div>
          <div>
            <dt>Endpoint</dt>
            <dd className="mono">{o.endpoint}</dd>
          </div>
          <div>
            <dt>iMessage</dt>
            <dd>
              {o.imessage} <span className="mini-mock">mock</span>
            </dd>
          </div>
          <div>
            <dt>Owner allowlist</dt>
            <dd>
              {o.ownerAllowlist} <span className="mini-mock">mock</span>
            </dd>
          </div>
        </dl>
      </section>
    );
  }

  if (agent.id === "ollama" && data.ollama) {
    const o = data.ollama;
    return (
      <section className="drawer-section">
        <h3 className="drawer-h3">
          Models <SourceBadge source="live" />
        </h3>
        {o.reachable ? (
          <ul className="model-list">
            {o.installed.map((m) => (
              <li key={m.id} className="model-row">
                <span className="mono model-name">{m.name}</span>
                <span className="mono dim model-size">{m.size}</span>
                <StatusBadge status={m.state} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">{o.error}</p>
        )}
      </section>
    );
  }

  if (agent.id === "obsidian" && data.obsidian) {
    const v = data.obsidian;
    return (
      <section className="drawer-section">
        <h3 className="drawer-h3">
          Vault <SourceBadge source="live" />
        </h3>
        <dl className="kv-grid">
          <div className="kv-wide">
            <dt>Vault path</dt>
            <dd className="mono breakable">{v.vaultPath}</dd>
          </div>
          <div>
            <dt>Notes</dt>
            <dd className="mono">{v.exists ? v.noteCount : "—"}</dd>
          </div>
        </dl>
        {v.exists ? (
          <ul className="cmd-list">
            {v.recentNotes.map((n) => (
              <li key={n.rel} className="cmd-row">
                <div className="cmd-info">
                  <span className="cmd-label">{n.name}</span>
                  <code className="cmd-code">{relativeTime(n.modified)}</code>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">{v.error}</p>
        )}
      </section>
    );
  }

  return null;
}
