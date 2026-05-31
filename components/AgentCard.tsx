"use client";

import type { Agent } from "@/lib/types";
import { routeForNode, stateTone, summarizeTasks, tasksForNode } from "@/lib/tasks";
import { StatusBadge } from "./StatusBadge";
import { SourceBadge } from "./SourceBadge";

// Clickable agent card — opens the detail drawer. The whole card is a button so
// it is keyboard-accessible. The card now surfaces the agent's current tasks,
// progress, connected model/tool, and points to the drawer where you can stage
// an instruction. Task data is demo (no live runner yet) and tagged as such.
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

  const tasks = tasksForNode(agent.id);
  const summary = summarizeTasks(tasks);
  const topTask = tasks.find((t) => t.state === "running") ?? tasks[0] ?? null;
  const route = routeForNode(agent.id);

  return (
    <button
      type="button"
      className={`card agent-card${offline ? " is-offline" : ""}`}
      onClick={onOpen}
      aria-label={`Open ${agent.name} details and stage instructions`}
    >
      <div className="agent-head">
        <div>
          <h3 className="agent-name">{agent.name}</h3>
          <p className="agent-role">{agent.role}</p>
        </div>
        <StatusBadge status={agent.status} />
      </div>

      <p className="agent-desc">{agent.description}</p>

      {/* Current tasks + progress */}
      <div className="agent-tasks">
        <div className="health-row">
          <span className="dim">
            Tasks <span className="mini-mock">demo</span>
          </span>
          <span className="mono">{summary.running} running · {summary.queued} queued</span>
        </div>
        {topTask && (
          <div className="agent-toptask">
            <div className="health-row">
              <span className="task-title-sm">{topTask.title}</span>
              <span className="mono dim">{topTask.progress}%</span>
            </div>
            <div className={`bar tone-${stateTone(topTask.state)}`} aria-hidden>
              <span className="bar-fill" style={{ width: `${topTask.progress}%` }} />
            </div>
            <span className="dim mono task-assigned-sm">⛓ {topTask.assigned}</span>
          </div>
        )}
      </div>

      <div className="agent-health">
        <div className="health-row">
          <span className="dim">Health</span>
          <span className="mono">{agent.health}%</span>
        </div>
        <div className={`bar tone-${healthTone}`} aria-hidden>
          <span className="bar-fill" style={{ width: `${agent.health}%` }} />
        </div>
      </div>

      <div className="agent-foot">
        <SourceBadge source={agent.source} />
        <span className="agent-open mono">inspect · stage · {route.href} →</span>
      </div>
    </button>
  );
}
