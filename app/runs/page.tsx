"use client";

import Link from "next/link";
import { activePipelines, recentRuns } from "@/data/mock";
import { nodeLabel, timelineTasks } from "@/lib/tasks";
import { kindCopy } from "@/lib/tasks";
import { GitNexusWorkflowPanel } from "@/components/GitNexusWorkflowPanel";
import { WorkflowCard } from "@/components/WorkflowCard";
import { QueueDrawer } from "@/components/QueueDrawer";
import { ExecutionsPanel } from "@/components/ExecutionsPanel";

// /runs — the staging queue (REAL, persists, gated by a human) plus a unified
// task-progress timeline and the mock run/pipeline panels (no live runner yet,
// tagged honestly). The Approval Gate is the headline: KRONOS records your
// decision but never auto-executes.
export default function RunsPage() {
  const running = activePipelines.filter((p) => p.status === "running").length;
  const timeline = timelineTasks();

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Runs &amp; Queue</h2>
        <p>The staging queue on the right is real and persists. The task timeline, run history, and pipelines are <strong>demo/mock</strong> — there is no live workflow runner yet, so they are clearly tagged.</p>
      </div>

      {/* Approval-gate banner — make the gate obvious */}
      <div className="gate-banner" role="note">
        <span className="gate-banner-dot" aria-hidden />
        <div>
          <strong>Approval gate is active.</strong> Staged instructions wait for a human decision in the queue →.
          KRONOS <strong>never auto-executes</strong> — approving only records intent for manual handoff.
        </div>
      </div>

      <div className="cockpit">
        <div className="cockpit-main">
          {/* REAL, queue-driven executions with honest status + ownership. */}
          <ExecutionsPanel />

          <section className="card panel" aria-label="Task progress timeline">
            <div className="panel-head">
              <span className="panel-title">Node task timeline</span>
              <span className="panel-meta"><span className="src-badge src-mock">DEMO</span>{timeline.length} tasks across nodes</span>
            </div>
            <p className="empty-note" style={{ marginTop: 0 }}>
              Illustrative per-node tasks (no live runner). Status is honest — there are no fake percentages here. Real work appears in <strong>Executions</strong> above once approved.
            </p>
            <ul className="timeline">
              {timeline.map(({ node, task }) => {
                const kind = kindCopy(task.kind);
                return (
                  <li key={task.id} className="timeline-row">
                    <div className="timeline-top">
                      <Link href={`/#${node}`} className="timeline-node" title={`Inspect ${nodeLabel(node)}`}>
                        {nodeLabel(node)}
                      </Link>
                      <Link href={task.route} className="timeline-title">{task.title}</Link>
                      <span className={`task-state qs-${task.state}`}>{task.state}</span>
                    </div>
                    <div className="task-foot mono dim">
                      <span>⛓ {task.assigned}</span>
                      <span style={{ color: kind.tone }}>{kind.label}</span>
                      <span>· {task.updated}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card panel">
            <div className="panel-head">
              <span className="panel-title">Workflow runs</span>
              <span className="panel-meta"><span className="src-badge src-mock">MOCK</span>illustrative</span>
            </div>
            <GitNexusWorkflowPanel runs={recentRuns} />
          </section>

          <section className="card panel">
            <div className="panel-head">
              <span className="panel-title">Active pipelines</span>
              <span className="panel-meta"><span className="src-badge src-mock">MOCK</span>{running} running</span>
            </div>
            <div className="workflow-grid">
              {activePipelines.map((p) => <WorkflowCard key={p.id} pipeline={p} />)}
            </div>
          </section>
        </div>

        <div className="cockpit-rail">
          <QueueDrawer />
        </div>
      </div>
    </div>
  );
}
