"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  Agent,
  DashEvent,
  GitNexusInfo,
  ObsidianInfo,
  OllamaInfo,
  OpenClawInfo,
  SystemStatus,
} from "@/lib/types";
import { activePipelines, recentRuns } from "@/data/mock";
import { CommandHeader } from "./CommandHeader";
import { MetricsBar } from "./MetricsBar";
import { SectionTitle } from "./SectionTitle";
import { AgentCard } from "./AgentCard";
import { AgentDrawer } from "./AgentDrawer";
import { LocalLLMConsole } from "./LocalLLMConsole";
import { EventStream } from "./EventStream";
import { GitNexusWorkflowPanel } from "./GitNexusWorkflowPanel";
import { WorkflowCard } from "./WorkflowCard";

const MAX_EVENTS = 60;
const REFRESH_MS = 20_000;

// Top-level client orchestrator: fetches live data, holds the SSE connection,
// owns the drawer selection, and lays out the dashboard.
export function Dashboard() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [ollama, setOllama] = useState<OllamaInfo | null>(null);
  const [gitnexus, setGitnexus] = useState<GitNexusInfo | null>(null);
  const [openclaw, setOpenclaw] = useState<OpenClawInfo | null>(null);
  const [obsidian, setObsidian] = useState<ObsidianInfo | null>(null);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [events, setEvents] = useState<DashEvent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [a, m, g, o, v, s] = await Promise.all([
        fetch("/api/agents").then((r) => r.json()),
        fetch("/api/models").then((r) => r.json()),
        fetch("/api/gitnexus").then((r) => r.json()),
        fetch("/api/openclaw").then((r) => r.json()),
        fetch("/api/obsidian").then((r) => r.json()),
        fetch("/api/status").then((r) => r.json()),
      ]);
      setAgents(a.agents ?? []);
      setOllama(m);
      setGitnexus(g);
      setOpenclaw(o);
      setObsidian(v);
      setSystem(s.system ?? null);
      setLoadError(null);
    } catch {
      setLoadError(
        "Could not reach the dashboard API. Is the dev server running?",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + slow periodic refresh of the heavier probes.
  useEffect(() => {
    loadAll();
    const id = setInterval(() => {
      fetch("/api/agents")
        .then((r) => r.json())
        .then((d) => setAgents(d.agents ?? []))
        .catch(() => {});
      fetch("/api/models")
        .then((r) => r.json())
        .then(setOllama)
        .catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [loadAll]);

  // SSE — live metrics + event feed. EventSource auto-reconnects on error.
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("tick", (e) => {
      try {
        setSystem(JSON.parse((e as MessageEvent).data));
      } catch {
        /* ignore malformed frame */
      }
    });
    es.addEventListener("log", (e) => {
      try {
        const evt = JSON.parse((e as MessageEvent).data) as DashEvent;
        // Dedupe by id — the stream replays recent events on each (re)connect.
        setEvents((prev) => (prev.some((p) => p.id === evt.id) ? prev : [evt, ...prev].slice(0, MAX_EVENTS)));
      } catch {
        /* ignore malformed frame */
      }
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  const selected = agents.find((a) => a.id === selectedId) ?? null;
  const runningPipelines = activePipelines.filter(
    (p) => p.status === "running",
  ).length;

  return (
    <main className="dashboard">
      <CommandHeader system={system} connected={connected} />
      <MetricsBar system={system} agents={agents} />

      {loadError && <div className="error-banner">⚠ {loadError}</div>}

      <section className="block" aria-label="AI OS agents">
        <SectionTitle
          title="AI OS Agents"
          meta={loading ? "loading…" : `${agents.length} tools · click a card`}
        />
        <div className="agent-grid">
          {loading
            ? Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card agent-card skeleton" aria-hidden />
              ))
            : agents.map((a) => (
                <AgentCard
                  key={a.id}
                  agent={a}
                  onOpen={() => setSelectedId(a.id)}
                />
              ))}
        </div>
      </section>

      <section className="block split-2" aria-label="Local LLM and events">
        <LocalLLMConsole ollama={ollama} loading={loading} />
        <EventStream events={events} connected={connected} />
      </section>

      <section className="block" aria-label="GitNexus and Helix workflows">
        <SectionTitle title="GitNexus / Helix Workflows" meta="mock" />
        <GitNexusWorkflowPanel runs={recentRuns} />
      </section>

      <section className="block" aria-label="Active pipelines">
        <SectionTitle
          title="Active Pipelines"
          meta={`${runningPipelines} running · mock`}
        />
        <div className="workflow-grid">
          {activePipelines.map((p) => (
            <WorkflowCard key={p.id} pipeline={p} />
          ))}
        </div>
      </section>

      <footer className="dashboard-foot">
        <span>AI Command Center v2 — interactive control dashboard</span>
        <span className="mono dim">
          live probes + mock · planned by Codex · built by Claude
        </span>
      </footer>

      {selected && (
        <AgentDrawer
          agent={selected}
          data={{ ollama, gitnexus, openclaw, obsidian }}
          events={events}
          onClose={() => setSelectedId(null)}
        />
      )}
    </main>
  );
}
