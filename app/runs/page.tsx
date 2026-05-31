"use client";

import { activePipelines, recentRuns } from "@/data/mock";
import { GitNexusWorkflowPanel } from "@/components/GitNexusWorkflowPanel";
import { WorkflowCard } from "@/components/WorkflowCard";
import { QueueDrawer } from "@/components/QueueDrawer";

// /runs — workflow runs + active pipelines (MOCK, no live runner yet, tagged
// honestly) alongside the REAL staging queue. The contrast is deliberate: the
// queue is genuinely functional; the run timeline is illustrative until a real
// runner exists.
export default function RunsPage() {
  const running = activePipelines.filter((p) => p.status === "running").length;
  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Runs &amp; Queue</h2>
        <p>The staging queue on the right is real and persists. The run timeline and pipelines below are <strong>mock</strong> — there is no live workflow runner yet, so they are clearly tagged.</p>
      </div>

      <div className="cockpit">
        <div className="cockpit-main">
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
