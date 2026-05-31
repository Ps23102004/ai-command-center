"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { StagedItem, StagedStatus } from "@/lib/types";
import { LOBES } from "@/lib/lobes";
import { relativeTime } from "@/lib/formatters";
import { ActionButton } from "./ActionButton";

// Live queue panel backed by /api/queue. Stages instructions (validated +
// forbidden-key swept server-side) and gates them with approve/reject. KRONOS
// never executes anything here — only stages and records a human decision.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function statusClass(s: StagedStatus) {
  return s === "approved" ? "qs-approved" : s === "rejected" ? "qs-rejected" : "qs-staged";
}

export function QueueDrawer() {
  const [items, setItems] = useState<StagedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // stage form — seed child to a valid option so the <select> is controlled
  // from the first render (no controlled/uncontrolled warning, no flash).
  const [roleId, setRoleId] = useState(LOBES[1].id); // default: coder
  const [childKey, setChildKey] = useState(() => slug(LOBES[1].children[0]?.label ?? ""));
  const [verb, setVerb] = useState("");
  const [title, setTitle] = useState("");

  const role = useMemo(() => LOBES.find((l) => l.id === roleId) ?? LOBES[0], [roleId]);
  const childOptions = useMemo(() => role.children.map((c) => slug(c.label)), [role]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/queue", { cache: "no-store" });
      const d = await res.json();
      setItems(d.items ?? []);
    } catch {
      /* leave previous items */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // keep child selection valid when role changes
    if (!childOptions.includes(childKey)) setChildKey(childOptions[0] ?? "");
  }, [childOptions, childKey]);

  async function stage(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const v = slug(verb).replace(/-/g, "");
    if (!v) return setErr("Enter a verb (e.g. refactor, review, save).");
    if (!title.trim()) return setErr("Enter a short title.");
    const fullVerb = `${roleId}.${childKey}.${v}`;
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verb: fullVerb, title: title.trim() }),
      });
      const d = await res.json();
      if (!d.ok) return setErr(d.error ?? "Could not stage.");
      setVerb("");
      setTitle("");
      await load();
    } catch {
      setErr("Network error staging instruction.");
    }
  }

  async function decide(id: string, status: StagedStatus) {
    setBusyId(id);
    try {
      await fetch("/api/queue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      await load();
    } catch {
      /* ignore; UI reloads next time */
    } finally {
      setBusyId(null);
    }
  }

  const pending = items.filter((i) => i.status === "staged").length;

  return (
    <section className="card panel" aria-label="Staging queue">
      <div className="panel-head">
        <span className="panel-title">Queue · Approval Gate</span>
        <span className="panel-meta">
          <span className="src-badge src-live">LIVE</span>
          {pending} pending
        </span>
      </div>

      <form className="queue-form" onSubmit={stage}>
        <div className="ask-row" style={{ gap: 8 }}>
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)} aria-label="Role">
            {LOBES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <select value={childKey} onChange={(e) => setChildKey(e.target.value)} aria-label="Child">
            {role.children.map((c) => <option key={slug(c.label)} value={slug(c.label)}>{c.label}</option>)}
          </select>
        </div>
        <input value={verb} onChange={(e) => setVerb(e.target.value)} placeholder="verb (e.g. refactor)" aria-label="Verb" />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="title — what to stage" aria-label="Title" />
        <div className="ask-row" style={{ justifyContent: "space-between" }}>
          <span className="dim mono" style={{ fontSize: 10.5 }}>{roleId}.{childKey || "…"}.{slug(verb).replace(/-/g, "") || "verb"}</span>
          <button type="submit" className="btn btn-primary btn-sm">Stage</button>
        </div>
        {err && <p className="action-hint" style={{ color: "var(--red)" }}>{err}</p>}
      </form>

      {loading ? (
        <div className="skeleton" style={{ height: 60, marginTop: 10 }} aria-hidden />
      ) : items.length === 0 ? (
        <p className="empty-note">No staged instructions yet. Stage one above — it is recorded, never executed.</p>
      ) : (
        <div className="queue-list">
          {items.map((it) => (
            <div key={it.id} className={`queue-item${it.sensitive ? " is-sensitive" : ""}`}>
              <div className="queue-top">
                <span className="queue-verb mono">{it.verb}</span>
                <span className={`queue-status ${statusClass(it.status)}`}>{it.status}</span>
              </div>
              <div className="queue-title">{it.title}</div>
              <div className="queue-handoff">{it.handoff}</div>
              <div className="dim mono" style={{ fontSize: 10.5, marginTop: 4 }}>
                {it.sensitive ? "⚠ sensitive · " : ""}{relativeTime(it.createdAt)}
              </div>
              {it.status === "staged" && (
                <div className="queue-actions">
                  <ActionButton label="Approve" tone="primary" busy={busyId === it.id} onClick={() => decide(it.id, "approved")} />
                  <ActionButton label="Reject" tone="danger" busy={busyId === it.id} onClick={() => decide(it.id, "rejected")} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="gate-caption">
        Approval gates <strong>staging only</strong> — KRONOS records your decision but never runs the instruction. Approved work is handed off manually.
      </p>
    </section>
  );
}
