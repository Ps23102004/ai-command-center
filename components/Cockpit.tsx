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

  // Deep-link support: `/#coder` opens the Coder inspector. Other routes link
  // back to a node this way (e.g. /code → "back to Coder node"). Selecting a
  // lobe writes the hash so the URL is shareable; closing clears it.
  useEffect(() => {
    const applyHash = () => {
      const id = window.location.hash.replace(/^#/, "");
      setSelectedId(id && lobeById(id) ? id : null);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
    };
  }, []);

  const selectNode = useCallback((id: string) => {
    setSelectedId(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", id ? `#${id}` : window.location.pathname);
    }
  }, []);

  const closeNode = useCallback(() => {
    setSelectedId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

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

  const installedModels = useMemo(
    () => (ollama?.installed ?? []).map((m) => m.name),
    [ollama],
  );

  // Derive each lobe's live state from the real probes — a lobe is only "live"
  // when its own real child models are actually installed (not merely because
  // Ollama is reachable). This keeps the brain honest.
  const liveness = useMemo<Record<string, boolean>>(() => {
    const codexOnline = agents.find((a) => a.id === "codex")?.status === "online";
    const hasModel = (id: string) =>
      LOBES.find((l) => l.id === id)?.children.some(
        (c) => c.kind === "model" && c.match && installedModels.some((n) => n.includes(c.match!)),
      ) ?? false;
    return {
      planner: codexOnline || hasModel("planner"),
      coder: hasModel("coder"),
      critic: hasModel("critic"),
      memory: !!obsidian?.exists,
      summarizer: hasModel("summarizer"),
      orchestrator: !!openclaw?.gatewayUp,
      gate: true,
    };
  }, [agents, obsidian, openclaw, installedModels]);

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
            onSelect={selectNode}
          />
          <PipelineStrip activeId="coder" onSelect={selectNode} />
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
          onClose={closeNode}
        />
      )}
    </div>
  );
}
