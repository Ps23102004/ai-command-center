"use client";

import Link from "next/link";
import type { AgentTask } from "@/lib/tasks";
import { kindCopy, stateTone } from "@/lib/tasks";

// Presentational task list with a progress bar per task. Shared by the cockpit
// inspector, /agents, /code, and /runs so every surface shows the same honest
// task shape (title, status, progress, assigned model/tool, kind, route).
//
// Each task title links to its route — so a task is itself a real, useful
// destination, not a dead row. `kind` is shown on every task so mock/simulated
// work is never mistaken for live execution.
export function TaskList({
  tasks,
  emptyNote = "No tasks for this node yet.",
  linkTitles = true,
}: {
  tasks: AgentTask[];
  emptyNote?: string;
  linkTitles?: boolean;
}) {
  if (tasks.length === 0) {
    return <p className="empty-note">{emptyNote}</p>;
  }
  return (
    <ul className="task-list">
      {tasks.map((t) => {
        const kind = kindCopy(t.kind);
        return (
          <li key={t.id} className="task-row">
            <div className="task-top">
              {linkTitles ? (
                <Link href={t.route} className="task-title" title={`Go to ${t.route}`}>
                  {t.title}
                </Link>
              ) : (
                <span className="task-title">{t.title}</span>
              )}
              <span className={`task-state qs-${t.state}`}>{t.state}</span>
            </div>
            <p className="task-desc dim">{t.description}</p>
            <div
              className={`bar tone-${stateTone(t.state)}`}
              role="progressbar"
              aria-label={`${t.title} progress`}
              aria-valuenow={t.progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span className="bar-fill" style={{ width: `${t.progress}%` }} />
            </div>
            <div className="task-foot mono dim">
              <span className="task-assigned">⛓ {t.assigned}</span>
              <span className="task-kind" style={{ color: kind.tone }}>{kind.label}</span>
              <span>{t.progress}%</span>
              <span>· {t.updated}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
