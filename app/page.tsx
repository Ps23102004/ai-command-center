import { CommandHeader } from "@/components/CommandHeader";
import { MetricTile } from "@/components/MetricTile";
import { SectionTitle } from "@/components/SectionTitle";
import { AgentStatusCard } from "@/components/AgentStatusCard";
import { LocalModelStatus } from "@/components/LocalModelStatus";
import { VaultStatusPanel } from "@/components/VaultStatusPanel";
import { GitNexusWorkflowPanel } from "@/components/GitNexusWorkflowPanel";
import { WorkflowCard } from "@/components/WorkflowCard";
import {
  activePipelines,
  agents,
  models,
  recentRuns,
  system,
  vault,
} from "@/data/mock";
import { formatMemory, formatPercent } from "@/lib/formatters";

// Server component. Imports mock data directly (per Codex review) — the
// /api/* route handlers expose the same data for the "backend API" surface.
export default function DashboardPage() {
  return (
    <main className="dashboard">
      <CommandHeader system={system} />

      <section className="metric-row" aria-label="System summary">
        <MetricTile
          label="Active Agents"
          value={`${system.activeAgents} / ${agents.length}`}
          hint="online in the OS"
          accent="cyan"
        />
        <MetricTile
          label="Queued Tasks"
          value={`${system.queuedTasks}`}
          hint="awaiting a runner"
          accent="violet"
        />
        <MetricTile
          label="CPU Load"
          value={formatPercent(system.cpuLoad)}
          hint="local host"
          accent="green"
        />
        <MetricTile
          label="Memory"
          value={formatMemory(system.memoryUsedGb, system.memoryTotalGb)}
          hint="resident"
          accent="amber"
        />
      </section>

      <section className="block" aria-label="AI OS agents">
        <SectionTitle title="AI OS Agents" meta={`${agents.length} tools`} />
        <div className="agent-grid">
          {agents.map((agent) => (
            <AgentStatusCard key={agent.id} agent={agent} />
          ))}
        </div>
      </section>

      <section className="block split-2" aria-label="Models and vault">
        <LocalModelStatus models={models} />
        <VaultStatusPanel vault={vault} />
      </section>

      <section className="block" aria-label="GitNexus and Helix workflows">
        <GitNexusWorkflowPanel runs={recentRuns} />
      </section>

      <section className="block" aria-label="Active pipelines">
        <SectionTitle
          title="Active Pipelines"
          meta={`${
            activePipelines.filter((p) => p.status === "running").length
          } running · ${activePipelines.length} total`}
        />
        <div className="workflow-grid">
          {activePipelines.map((pipeline) => (
            <WorkflowCard key={pipeline.id} pipeline={pipeline} />
          ))}
        </div>
      </section>

      <footer className="dashboard-foot">
        <span>AI Command Center — demo build · mock data, no live services</span>
        <span className="mono dim">planned by Codex · built by Claude</span>
      </footer>
    </main>
  );
}
