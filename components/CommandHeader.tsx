"use client";

import type { SystemStatus } from "@/lib/types";
import { LiveClock } from "./LiveClock";
import { ConnectionDot } from "./ConnectionDot";

// Top command bar: brand, environment, live SSE connection state, clock.
export function CommandHeader({
  system,
  connected,
}: {
  system: SystemStatus | null;
  connected: boolean;
}) {
  return (
    <header className="command-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden>
          ◇
        </div>
        <div>
          <h1 className="brand-title">AI Command Center</h1>
          <p className="brand-sub">
            AI Operating System · interactive control surface
          </p>
        </div>
      </div>
      <div className="header-meta">
        <span className="env-badge">local-demo</span>
        <ConnectionDot connected={connected} />
        <span className="header-stat mono">
          <span className="dim">app</span> {system ? system.appUptime : "—"}
        </span>
        <LiveClock />
      </div>
    </header>
  );
}
