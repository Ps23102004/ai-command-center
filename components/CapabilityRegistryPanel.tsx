"use client";

import { useEffect, useState } from "react";
import type { CapabilityProvider } from "@/lib/registry/types";
import { statusLabel, statusTone } from "@/lib/registry/types";
import { relativeTime } from "@/lib/formatters";

// Live capability registry table. Reads /api/registry — every status shown here
// is the result of a real probe (never simulated). Used on /system and
// /settings. No layout redesign: reuses the existing card/panel + tone classes.
export function CapabilityRegistryPanel() {
  const [providers, setProviders] = useState<CapabilityProvider[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/registry", { cache: "no-store" });
      const d = await res.json();
      setProviders(d.providers ?? []);
      setCheckedAt(d.checkedAt ?? null);
    } catch {
      setErr("Could not reach /api/registry. Is the dev server running?");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const agents = providers.filter((p) => p.kind === "agent");
  const tools = providers.filter((p) => p.kind === "tool");

  return (
    <section className="card panel" aria-label="Capability registry">
      <div className="panel-head">
        <span className="panel-title">Capability registry</span>
        <span className="panel-meta">
          <span className="src-badge src-live">LIVE</span>
          {checkedAt ? `checked ${relativeTime(checkedAt)}` : "—"}
          <button className="btn btn-sm" style={{ marginLeft: 8 }} onClick={load} aria-label="Re-check now">
            Re-check
          </button>
        </span>
      </div>

      {err && <p className="action-hint" style={{ color: "var(--red)" }}>{err}</p>}
      {loading ? (
        <div className="skeleton" style={{ height: 120 }} aria-hidden />
      ) : (
        <>
          <RegistryGroup title="Agents (assignable)" rows={agents} />
          <RegistryGroup title="Tools (capability only)" rows={tools} />
        </>
      )}
    </section>
  );
}

function RegistryGroup({ title, rows }: { title: string; rows: CapabilityProvider[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="cap-group">
      <div className="cap-group-title mono dim">{title}</div>
      <ul className="cap-list">
        {rows.map((p) => (
          <li key={p.id} className="cap-row">
            <div className="cap-main">
              <span className="cap-name">{p.label}</span>
              <span className={`task-state tone-${statusTone(p.status)} cap-status`}>{statusLabel(p.status)}</span>
              {p.version && <span className="cap-version mono dim">{p.version}</span>}
            </div>
            <div className="cap-caps">
              {p.capabilities.map((c) => (
                <span key={c} className="cap-pill">{c}</span>
              ))}
            </div>
            <div className="cap-detail dim">{p.detail}</div>
            <div className="cap-foot mono dim">checked {relativeTime(p.lastCheckedAt)}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
