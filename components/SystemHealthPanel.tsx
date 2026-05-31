"use client";

import type { SystemStatus } from "@/lib/types";
import { formatMemory, formatPercent } from "@/lib/formatters";

// Live host health, fed by the SSE `tick` frames (same source the original
// dashboard uses). Degrades to a skeleton/empty state instead of throwing.
export function SystemHealthPanel({ system }: { system: SystemStatus | null }) {
  return (
    <section className="card panel" aria-label="System health">
      <div className="panel-head">
        <span className="panel-title">System Health</span>
        <span className="panel-meta">
          <span className="src-badge src-live">LIVE</span>
          {system ? system.platform.split(" ")[0] : "host"}
        </span>
      </div>

      {!system ? (
        <div className="skeleton" style={{ height: 120 }} aria-hidden />
      ) : (
        <>
          <div className="health-grid">
            <div className="health-stat">
              <div className="health-k">CPU load</div>
              <div className="health-v">{formatPercent(system.cpuLoad)} <small>/ {system.cpuCount} cores</small></div>
              <div className="bar"><span className="bar-fill" style={{ width: formatPercent(system.cpuLoad) }} /></div>
            </div>
            <div className="health-stat">
              <div className="health-k">Memory</div>
              <div className="health-v">{formatMemory(system.memUsedGb, system.memTotalGb)}</div>
              <div className="bar"><span className="bar-fill" style={{ width: formatPercent(system.memUsedGb / system.memTotalGb) }} /></div>
            </div>
            <div className="health-stat">
              <div className="health-k">Host uptime</div>
              <div className="health-v">{system.hostUptime}</div>
            </div>
            <div className="health-stat">
              <div className="health-k">App uptime</div>
              <div className="health-v">{system.appUptime}</div>
            </div>
          </div>
          <div className="panel-meta dim mono" style={{ marginTop: 10 }}>
            node {system.nodeVersion} · {system.activeAgents}/{system.totalAgents} agents active
          </div>
        </>
      )}
    </section>
  );
}
