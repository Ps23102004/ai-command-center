"use client";

import { useEffect, useState } from "react";
import type { DashEvent } from "@/lib/types";
import { EventStream } from "@/components/EventStream";

const MAX_EVENTS = 80;
const PROBES = ["status", "models", "gitnexus", "openclaw", "obsidian", "agents"];

// /observer — the engineering DEBUG view (amber chrome). Live SSE feed + a raw
// probe JSON inspector. Deliberately unpolished telemetry, not an operator
// surface.
export default function ObserverPage() {
  const [events, setEvents] = useState<DashEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [probe, setProbe] = useState("status");
  const [raw, setRaw] = useState<string>("loading…");

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("log", (e) => {
      try {
        const evt = JSON.parse((e as MessageEvent).data) as DashEvent;
        // Dedupe by id: the SSE stream replays recent events on every (re)connect,
        // so without this the feed would accumulate duplicate task rows.
        setEvents((prev) => (prev.some((p) => p.id === evt.id) ? prev : [evt, ...prev].slice(0, MAX_EVENTS)));
      } catch {}
    });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  useEffect(() => {
    setRaw("loading…");
    fetch(`/api/${probe}`)
      .then((r) => r.json())
      .then((d) => setRaw(JSON.stringify(d, null, 2)))
      .catch((e) => setRaw(`error: ${String(e)}`));
  }, [probe]);

  return (
    <div className="route-wrap observer">
      <div className="page-head">
        <span className="debug-chip">● DEBUG · OBSERVER</span>
        <h2 style={{ marginTop: 8 }}>Observer</h2>
        <p>Raw telemetry for engineering. The live event stream and the unfiltered probe payloads — exactly what the APIs return.</p>
      </div>

      <div className="cockpit">
        <div className="cockpit-main">
          <section className="card panel" aria-label="Raw probe inspector">
            <div className="panel-head">
              <span className="panel-title">Raw probe payload</span>
              <select value={probe} onChange={(e) => setProbe(e.target.value)} aria-label="Probe" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text)", padding: "6px 10px", fontFamily: "inherit", fontSize: 12 }}>
                {PROBES.map((p) => <option key={p} value={p}>/api/{p}</option>)}
              </select>
            </div>
            <pre className="json-view">{raw}</pre>
          </section>
        </div>
        <div className="cockpit-rail">
          <EventStream events={events} connected={connected} />
        </div>
      </div>
    </div>
  );
}
