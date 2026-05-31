import type { WorkflowRun } from "@/lib/types";
import { toneForStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { formatDuration, relativeTime } from "@/lib/formatters";

// Recent GitNexus / Helix workflow runs, each with a step timeline.
export function GitNexusWorkflowPanel({ runs }: { runs: WorkflowRun[] }) {
  return (
    <section className="card panel">
      <div className="panel-head">
        <h2 className="panel-title">GitNexus / Helix Workflows</h2>
        <span className="panel-meta mono">{runs.length} recent runs</span>
      </div>
      <ul className="run-list">
        {runs.map((run) => (
          <li key={run.id} className="run-row">
            <div className="run-top">
              <span className="run-name">{run.name}</span>
              <StatusBadge status={run.status} />
            </div>
            <div className="run-meta mono dim" suppressHydrationWarning>
              started {relativeTime(run.startedAt)}
              {run.durationSec > 0 ? ` · ${formatDuration(run.durationSec)}` : ""}
            </div>
            <ol className="step-track">
              {run.steps.map((step, i) => (
                <li
                  key={`${run.id}-${i}`}
                  className={`step tone-${toneForStatus(step.status)}`}
                >
                  <span className="step-dot" aria-hidden />
                  <span className="step-name">{step.name}</span>
                  <span className="step-tool mono dim">{step.tool}</span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}
