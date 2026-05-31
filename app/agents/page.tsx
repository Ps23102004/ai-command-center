"use client";

import { useEffect, useState } from "react";
import type { Agent, GitNexusInfo, ObsidianInfo, OllamaInfo, OpenClawInfo } from "@/lib/types";
import { AgentCard } from "@/components/AgentCard";
import { AgentDrawer, type DrawerData } from "@/components/AgentDrawer";

// /agents — the real agent/tool roster (live where probeable). Reuses the
// original AgentCard + AgentDrawer so the proven backend wiring is untouched.
export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [data, setData] = useState<DrawerData>({ ollama: null, gitnexus: null, openclaw: null, obsidian: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Deep-link: `/agents#coder` opens that agent's drawer. Lets the cockpit and
  // other routes hand off to a specific agent with shareable URL state.
  useEffect(() => {
    const applyHash = () => setSelectedId(window.location.hash.replace(/^#/, "") || null);
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const open = (id: string) => {
    setSelectedId(id);
    window.history.replaceState(null, "", `#${id}`);
  };
  const close = () => {
    setSelectedId(null);
    window.history.replaceState(null, "", window.location.pathname);
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/agents").then((r) => r.json()),
      fetch("/api/models").then((r) => r.json()),
      fetch("/api/gitnexus").then((r) => r.json()),
      fetch("/api/openclaw").then((r) => r.json()),
      fetch("/api/obsidian").then((r) => r.json()),
    ])
      .then(([a, m, g, o, v]: [{ agents?: Agent[] }, OllamaInfo, GitNexusInfo, OpenClawInfo, ObsidianInfo]) => {
        setAgents(a.agents ?? []);
        setData({ ollama: m, gitnexus: g, openclaw: o, obsidian: v });
      })
      .catch(() => setErr("Could not load agent data. Is the dev server running?"))
      .finally(() => setLoading(false));
  }, []);

  const selected = agents.find((a) => a.id === selectedId) ?? null;

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Agents</h2>
        <p>Every tool in the PulseOS stack. Status is probed live where possible; simulated tools are tagged honestly. Click a card for details.</p>
      </div>
      {err && <div className="error-banner">⚠ {err}</div>}
      <div className="agent-grid">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="card agent-card skeleton" aria-hidden />)
          : agents.map((a) => <AgentCard key={a.id} agent={a} onOpen={() => open(a.id)} />)}
      </div>
      {selected && (
        <AgentDrawer agent={selected} data={data} events={[]} onClose={close} />
      )}
    </div>
  );
}
