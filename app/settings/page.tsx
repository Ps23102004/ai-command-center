"use client";

import { useEffect, useState } from "react";
import type { ObsidianInfo, OllamaInfo, OpenClawInfo } from "@/lib/types";
import { CapabilityRegistryPanel } from "@/components/CapabilityRegistryPanel";

// /settings — read-only configuration surface. Shows the endpoints PulseOS is
// ACTUALLY using (resolved server-side and returned by the probes) plus the
// route map. No secrets, tokens, or env values are ever displayed.
const ROUTES: [string, string][] = [
  ["/", "Neural Cockpit — the operator brain"],
  ["/agents", "Agent / tool roster"],
  ["/runs", "Workflow runs (mock) + staging queue (live)"],
  ["/memory", "Obsidian vault — long-term memory"],
  ["/code", "GitNexus code intelligence"],
  ["/system", "Original dashboard (host health, console)"],
  ["/observer", "Engineering DEBUG telemetry"],
  ["/settings", "This page"],
];

export default function SettingsPage() {
  const [endpoints, setEndpoints] = useState<{ k: string; v: string; live: boolean }[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/models").then((r) => r.json()),
      fetch("/api/openclaw").then((r) => r.json()),
      fetch("/api/obsidian").then((r) => r.json()),
    ])
      .then(([m, o, v]: [OllamaInfo, OpenClawInfo, ObsidianInfo]) => {
        setEndpoints([
          { k: "Ollama runtime", v: m.endpoint, live: m.reachable },
          { k: "OpenClaw gateway", v: o.endpoint, live: o.gatewayUp },
          { k: "Obsidian vault", v: v.vaultPath, live: v.exists },
        ]);
      })
      .catch(() => setErr("Could not reach the probe APIs. Is the dev server running?"));
  }, []);

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Settings</h2>
        <p>Read-only. These are the endpoints PulseOS resolved at runtime (overridable via <code>OLLAMA_HOST</code>, <code>OPENCLAW_PORT</code>, <code>OBSIDIAN_VAULT_PATH</code>). No secrets are shown or stored.</p>
      </div>
      {err && <div className="error-banner">⚠ {err}</div>}

      {/* Capability registry — availability / version / capabilities / last-check. */}
      <CapabilityRegistryPanel />

      <section className="card panel" aria-label="Resolved endpoints">
        <div className="panel-head"><span className="panel-title">Resolved endpoints</span></div>
        {endpoints.length === 0 ? (
          <div className="skeleton" style={{ height: 80 }} aria-hidden />
        ) : (
          <ul className="cmd-list">
            {endpoints.map((e) => (
              <li key={e.k} className="cmd-row">
                <span className="cmd-info">
                  <span className="cmd-label">{e.k}</span>
                  <span className="cmd-code mono">{e.v}</span>
                </span>
                <span className={`src-badge ${e.live ? "src-live" : "src-mock"}`}>{e.live ? "reachable" : "offline"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card panel" aria-label="Route map">
        <div className="panel-head"><span className="panel-title">Route map</span></div>
        <ul className="cmd-list">
          {ROUTES.map(([path, desc]) => (
            <li key={path} className="cmd-row">
              <span className="cmd-info">
                <span className="cmd-label mono">{path}</span>
                <span className="cmd-code" style={{ fontFamily: "var(--font-sans)" }}>{desc}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
