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
      .finally(() => setLoading(false));
  }, []);

  const selected = agents.find((a) => a.id === selectedId) ?? null;

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Agents</h2>
        <p>Every tool in the PulseOS stack. Status is probed live where possible; simulated tools are tagged honestly. Click a card for details.</p>
      </div>
      <div className="agent-grid">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="card agent-card skeleton" aria-hidden />)
          : agents.map((a) => <AgentCard key={a.id} agent={a} onOpen={() => setSelectedId(a.id)} />)}
      </div>
      {selected && (
        <AgentDrawer agent={selected} data={data} events={[]} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}
