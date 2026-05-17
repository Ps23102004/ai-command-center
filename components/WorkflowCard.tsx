import type { Pipeline } from "@/lib/types";
import { toneForStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

// Active pipeline card with a progress bar.
export function WorkflowCard({ pipeline }: { pipeline: Pipeline }) {
  const tone = toneForStatus(pipeline.status);
  return (
    <article className="card workflow-card">
      <header className="workflow-head">
        <h3 className="workflow-name">{pipeline.name}</h3>
        <StatusBadge status={pipeline.status} />
      </header>
      <p className="workflow-step">{pipeline.currentStep}</p>
      <div
        className={`bar tone-${tone}`}
        role="progressbar"
        aria-label={`${pipeline.name} progress`}
        aria-valuenow={pipeline.progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span className="bar-fill" style={{ width: `${pipeline.progress}%` }} />
      </div>
      <footer className="workflow-foot mono dim">
        <span>owner · {pipeline.owner}</span>
        <span>{pipeline.progress}%</span>
      </footer>
    </article>
  );
}
