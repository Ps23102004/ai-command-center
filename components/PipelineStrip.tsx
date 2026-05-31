"use client";

import Link from "next/link";
import { PIPELINE, lobeById } from "@/lib/lobes";

// The PulseOS flow, visualized: User → Planner → Coder (GitNexus maps impact)
// → Critic → Memory → Approval → Staged.
//
// Clickability: nodes that map to a brain lobe open that lobe's inspector — via
// the `onSelect` callback when rendered inside the cockpit (reliable, no hash
// event needed), or as a `/#id` link fallback when reused elsewhere. "Staged"
// links to /runs. The "User task" entry node is the pipeline input, not a
// destination, so it is a plain, clearly NON-clickable chip — not a dead button.

export function PipelineStrip({
  activeId,
  onSelect,
}: {
  activeId?: string;
  /** when provided (cockpit), lobe stages call this to open the inspector */
  onSelect?: (id: string) => void;
}) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="section-meta dim" style={{ marginBottom: 10 }}>
        PIPELINE · how a task flows through PulseOS — click a stage to inspect it
      </div>
      <div className="pipeline">
        {PIPELINE.map((node, i) => {
          const isLobe = !!lobeById(node.id);
          const isStaged = node.id === "staged";
          const interactive = isLobe || isStaged;
          const cls = `pipe-node${activeId === node.id ? " is-active" : ""}${interactive ? " is-link" : " is-static"}`;
          const inner = (
            <>
              <div className="pipe-name">{node.label}</div>
              {node.note && <div className="pipe-note">{node.note}</div>}
            </>
          );

          let el: React.ReactNode;
          if (isLobe && onSelect) {
            el = (
              <button type="button" className={cls} title={`Inspect ${node.label}`} onClick={() => onSelect(node.id)}>
                {inner}
              </button>
            );
          } else if (isLobe) {
            el = (
              <Link href={`/#${node.id}`} className={cls} title={`Inspect ${node.label}`}>
                {inner}
              </Link>
            );
          } else if (isStaged) {
            el = (
              <Link href="/runs" className={cls} title="Open the staging queue">
                {inner}
              </Link>
            );
          } else {
            el = <div className={cls} aria-hidden>{inner}</div>;
          }

          return (
            <div key={node.id} style={{ display: "contents" }}>
              {el}
              {i < PIPELINE.length - 1 && <span className="pipe-arrow" aria-hidden>→</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
