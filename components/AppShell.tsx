"use client";

import { NavRail } from "./NavRail";
import { LiveClock } from "./LiveClock";

// Chrome shared by every route: a fixed nav rail + a brand bar reading the
// locked PulseOS/Kronos identity. Page content renders in `children`.
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <NavRail />
      <div className="shell-main">
        <header className="brand-bar">
          <div>
            <h1>
              PULSEOS / <span className="accent">KRONOS</span>
            </h1>
            <div className="brand-sub dim mono">AI OPERATING SYSTEM · operator cockpit</div>
          </div>
          <div className="header-stat mono">
            <LiveClock />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
