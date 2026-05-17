"use client";

import { MetricTile } from "./MetricTile";
import type { Agent, SystemStatus } from "@/lib/types";
import { formatMemory, formatPercent } from "@/lib/formatters";

// Top summary row. `system` is refreshed live by the SSE tick stream.
export function MetricsBar({
  system,
  agents,
}: {
  system: SystemStatus | null;
  agents: Agent[];
}) {
  const active = agents.filter((a) => a.status !== "offline").length;
  return (
    <section className="metric-row" aria-label="System summary">
      <MetricTile
        label="Active Agents"
        value={agents.length ? `${active} / ${agents.length}` : "—"}
        hint="online in the OS"
        accent="cyan"
      />
      <MetricTile
        label="CPU Load"
        value={system ? formatPercent(system.cpuLoad) : "—"}
        hint={system ? `${system.cpuCount} cores · live` : "loading…"}
        accent="violet"
      />
      <MetricTile
        label="Memory"
        value={system ? formatMemory(system.memUsedGb, system.memTotalGb) : "—"}
        hint="resident · live"
        accent="green"
      />
      <MetricTile
        label="Host Uptime"
        value={system ? system.hostUptime : "—"}
        hint={system ? system.platform : "loading…"}
        accent="amber"
      />
    </section>
  );
}
