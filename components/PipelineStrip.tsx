"use client";

import { PIPELINE } from "@/lib/lobes";

// The PulseOS flow, visualized: User → Planner → Coder (GitNexus maps impact)
// → Critic → Memory → Approval → Staged. Presentational; `activeId` highlights
// the current stage if one is known.
export function PipelineStrip({ activeId }: { activeId?: string }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="section-meta dim" style={{ marginBottom: 10 }}>PIPELINE · how a task flows through PulseOS</div>
      <div className="pipeline">
        {PIPELINE.map((node, i) => (
          <div key={node.id} style={{ display: "contents" }}>
            <div className={`pipe-node${activeId === node.id ? " is-active" : ""}`}>
              <div className="pipe-name">{node.label}</div>
              {node.note && <div className="pipe-note">{node.note}</div>}
            </div>
            {i < PIPELINE.length - 1 && <span className="pipe-arrow" aria-hidden>→</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
