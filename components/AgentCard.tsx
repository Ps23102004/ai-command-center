"use client";

import type { Agent } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { SourceBadge } from "./SourceBadge";

// Clickable agent card — opens the detail drawer. The whole card is a button
// so it is keyboard-accessible.
export function AgentCard({
  agent,
  onOpen,
}: {
  agent: Agent;
  onOpen: () => void;
}) {
  const offline = agent.status === "offline";
  const healthTone =
    agent.health >= 90 ? "good" : agent.health >= 60 ? "warn" : "bad";

  return (
    <button
      type="button"
      className={`card agent-card${offline ? " is-offline" : ""}`}
      onClick={onOpen}
      aria-label={`Open ${agent.name} details`}
    >
      <div className="agent-head">
        <div>
          <h3 className="agent-name">{agent.name}</h3>
          <p className="agent-role">{agent.role}</p>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      <p className="agent-desc">{agent.description}</p>

      <div className="agent-health">
        <div className="health-row">
          <span className="dim">Health</span>
          <span className="mono">{agent.health}%</span>
        </div>
        <div className={`bar tone-${healthTone}`}>
          <span className="bar-fill" style={{ width: `${agent.health}%` }} />
        </div>
      </div>

      <div className="agent-foot">
        <SourceBadge source={agent.source} />
        <span className="agent-open mono">details →</span>
      </div>
    </button>
  );
}
