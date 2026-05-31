"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  Agent,
  DashEvent,
  ObsidianInfo,
  OllamaInfo,
  OpenClawInfo,
  SystemStatus,
} from "@/lib/types";
import { LOBES, lobeById } from "@/lib/lobes";
import { NeuralBrain } from "./NeuralBrain";
import { PipelineStrip } from "./PipelineStrip";
import { LobeInspector } from "./LobeInspector";
import { ModelRegistry } from "./ModelRegistry";
import { SystemHealthPanel } from "./SystemHealthPanel";
import { EventStream } from "./EventStream";
import { QueueDrawer } from "./QueueDrawer";

const MAX_EVENTS = 60;
const REFRESH_MS = 20_000;

// `/` — the KRONOS Neural Cockpit. Reuses the original dashboard's live-data
// pattern (REST probes + SSE) but presents it as an interactive brain. All data
// is real or honestly tagged; nothing is hardcoded.
export function Cockpit() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [ollama, setOllama] = useState<OllamaInfo | null>(null);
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
      const [a, m, o, v, s] = await Promise.all([
        fetch("/api/agents").then((r) => r.json()),
        fetch("/api/models").then((r) => r.json()),
        fetch("/api/openclaw").then((r) => r.json()),
        fetch("/api/obsidian").then((r) => r.json()),
        fetch("/api/status").then((r) => r.json()),
      ]);
      setAgents(a.agents ?? []);
      setOllama(m);
      setOpenclaw(o);
      setObsidian(v);
      setSystem(s.system ?? null);
      setLoadError(null);
    } catch {
      setLoadError("Could not reach the cockpit API. Is the dev server running?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const id = setInterval(() => {
      fetch("/api/agents").then((r) => r.json()).then((d) => setAgents(d.agents ?? [])).catch(() => {});
      fetch("/api/models").then((r) => r.json()).then(setOllama).catch(() => {});
      fetch("/api/obsidian").then((r) => r.json()).then(setObsidian).catch(() => {});
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [loadAll]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("tick", (e) => {
      try { setSystem(JSON.parse((e as MessageEvent).data)); } catch {}
    });
    es.addEventListener("log", (e) => {
      try {
        const evt = JSON.parse((e as MessageEvent).data) as DashEvent;
        setEvents((prev) => [evt, ...prev].slice(0, MAX_EVENTS));
      } catch {}
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  // Derive each lobe's live state from the real probes.
  const liveness = useMemo<Record<string, boolean>>(() => {
    const codexOnline = agents.find((a) => a.id === "codex")?.status === "online";
    const ollamaUp = !!ollama?.reachable;
    return {
      planner: codexOnline || ollamaUp,
      coder: ollamaUp,
      critic: ollamaUp,
      memory: !!obsidian?.exists,
      summarizer: ollamaUp,
      orchestrator: !!openclaw?.gatewayUp,
      gate: true,
    };
  }, [agents, ollama, obsidian, openclaw]);

  const installedModels = useMemo(
    () => (ollama?.installed ?? []).map((m) => m.name),
    [ollama],
  );

  const selectedLobe = selectedId ? lobeById(selectedId) : null;
  const liveLobes = LOBES.filter((l) => l.reality === "real" && liveness[l.id]).length;

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Neural Cockpit</h2>
        <p>
          The PulseOS brain — a magenta core orchestrating seven lobes. Click any lobe to inspect its
          models, tools, and live status. {liveLobes} of {LOBES.filter((l) => l.reality === "real").length} real
          lobes are currently live.
        </p>
      </div>

      {loadError && <div className="error-banner">⚠ {loadError}</div>}

      <div className="cockpit">
        <div className="cockpit-main">
          <NeuralBrain
            liveness={liveness}
            installedModels={installedModels}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          <PipelineStrip activeId="coder" />
        </div>

        <div className="cockpit-rail">
          <SystemHealthPanel system={system} />
          <ModelRegistry ollama={ollama} loading={loading} />
          <QueueDrawer />
          <EventStream events={events} connected={connected} />
        </div>
      </div>

      {selectedLobe && (
        <LobeInspector
          lobe={selectedLobe}
          live={!!liveness[selectedLobe.id]}
          installedModels={installedModels}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
