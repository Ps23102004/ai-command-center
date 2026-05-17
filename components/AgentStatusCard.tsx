import type { Agent } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

// One card per AI OS tool: name, role, status, health bar, key stats.
export function AgentStatusCard({ agent }: { agent: Agent }) {
  const offline = agent.status === "offline";
  const healthTone =
    agent.health >= 90 ? "good" : agent.health >= 60 ? "warn" : "bad";
  return (
    <article className={`card agent-card${offline ? " is-offline" : ""}`}>
      <header className="agent-head">
        <div>
          <h3 className="agent-name">{agent.name}</h3>
          <p className="agent-role">{agent.role}</p>
        </div>
        <StatusBadge status={agent.status} />
      </header>

      <p className="agent-desc">{agent.description}</p>

      <div className="agent-health">
        <div className="health-row">
          <span className="dim">Health</span>
          <span className="mono">{agent.health}%</span>
        </div>
        <div
          className={`bar tone-${healthTone}`}
          role="progressbar"
          aria-label={`${agent.name} health`}
          aria-valuenow={agent.health}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="bar-fill" style={{ width: `${agent.health}%` }} />
        </div>
      </div>

      <dl className="agent-stats">
        <div>
          <dt className="dim">Latency</dt>
          <dd className="mono">{offline ? "—" : `${agent.latencyMs} ms`}</dd>
        </div>
        <div>
          <dt className="dim">Tasks today</dt>
          <dd className="mono">{agent.tasksToday}</dd>
        </div>
      </dl>
    </article>
  );
}
