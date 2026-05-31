"use client";

import { useMemo, useState } from "react";

// Reusable "stage an instruction" box. Posts to the EXISTING safe queue API
// (POST /api/queue) which validates + forbidden-key-sweeps the payload and
// appends it to an append-only log. KRONOS NEVER executes a staged item — this
// box can only record intent for a human to approve. The honest handoff label
// the server returns is shown back so the operator knows what *would* happen.
//
// Used from the cockpit node inspector and the /agents drawer so any node can
// stage work without leaving its panel.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const verbSlug = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

type StageResult =
  | { ok: true; verb: string; handoff: string; sensitive: boolean }
  | { ok: false; error: string };

export function StageInstruction({
  node,
  childOptions,
  onStaged,
}: {
  /** role id used as the first verb segment — must be lowercase letters */
  node: string;
  /** child labels the instruction can target (models/tools for this node) */
  childOptions: string[];
  /** called after a successful stage so a parent can refresh its queue view */
  onStaged?: () => void;
}) {
  const children = useMemo(
    () => childOptions.map((label) => ({ label, value: slug(label) })).filter((c) => c.value),
    [childOptions],
  );
  const [child, setChild] = useState(() => children[0]?.value ?? "task");
  const [verb, setVerb] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StageResult | null>(null);

  const effectiveChild = children.find((c) => c.value === child)?.value ?? children[0]?.value ?? "task";
  const preview = `${node}.${effectiveChild || "child"}.${verbSlug(verb) || "verb"}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = verbSlug(verb);
    if (!v) return setResult({ ok: false, error: "Enter a verb (e.g. refactor, review, save)." });
    if (!title.trim()) return setResult({ ok: false, error: "Enter a short title." });
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verb: `${node}.${effectiveChild}.${v}`, title: title.trim() }),
      });
      const d = await res.json();
      if (!d.ok) {
        setResult({ ok: false, error: d.error ?? "Could not stage." });
      } else {
        setResult({ ok: true, verb: d.item.verb, handoff: d.item.handoff, sensitive: d.item.sensitive });
        setVerb("");
        setTitle("");
        onStaged?.();
      }
    } catch {
      setResult({ ok: false, error: "Network error staging instruction." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="queue-form stage-box" onSubmit={submit}>
      {children.length > 0 && (
        <select value={child} onChange={(e) => setChild(e.target.value)} aria-label="Target model or tool">
          {children.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      )}
      <input value={verb} onChange={(e) => setVerb(e.target.value)} placeholder="verb (e.g. refactor)" aria-label="Instruction verb" />
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="title — what to stage" aria-label="Instruction title" />
      <div className="ask-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span className="dim mono" style={{ fontSize: 10.5 }}>{preview}</span>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy ? "staging…" : "Stage instruction"}
        </button>
      </div>
      {result &&
        (result.ok ? (
          <p className="action-hint" style={{ color: "var(--green)" }}>
            ✓ Staged <code>{result.verb}</code>{result.sensitive ? " · ⚠ sensitive" : ""} — {result.handoff}
          </p>
        ) : (
          <p className="action-hint" style={{ color: "var(--red)" }}>{result.error}</p>
        ))}
      <p className="action-hint dim" style={{ fontSize: 10.5 }}>
        Staged to the approval gate · never executed. Approve it on <strong>/runs</strong> to hand off manually.
      </p>
    </form>
  );
}
