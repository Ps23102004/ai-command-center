import type { SystemStatus } from "@/lib/types";
import { LiveClock } from "./LiveClock";

// Top command bar: brand, environment badge, uptime, live clock.
export function CommandHeader({ system }: { system: SystemStatus }) {
  return (
    <header className="command-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden>
          ◇
        </div>
        <div>
          <h1 className="brand-title">AI Command Center</h1>
          <p className="brand-sub">AI Operating System · live status surface</p>
        </div>
      </div>
      <div className="header-meta">
        <span className="env-badge">{system.environment}</span>
        <span className="header-stat mono">
          <span className="dim">uptime</span> {system.uptime}
        </span>
        <LiveClock />
      </div>
    </header>
  );
}
