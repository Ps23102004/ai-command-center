"use client";

import type { DashEvent } from "@/lib/types";
import { toneForStatus } from "@/lib/types";
import { clockTime } from "@/lib/formatters";
import { ConnectionDot } from "./ConnectionDot";

// Live SSE event feed — newest first.
export function EventStream({
  events,
  connected,
}: {
  events: DashEvent[];
  connected: boolean;
}) {
  return (
    <section className="card panel event-panel">
      <div className="panel-head">
        <h2 className="panel-title">Live Event Stream</h2>
        <ConnectionDot connected={connected} />
      </div>
      {events.length === 0 ? (
        <p className="empty-note">Waiting for events from /api/events…</p>
      ) : (
        <ul className="event-list">
          {events.map((e) => (
            <li key={e.id} className={`event-row tone-${toneForStatus(e.level)}`}>
              <span className="event-dot" aria-hidden />
              <time className="event-time mono">{clockTime(e.ts)}</time>
              <span className="event-src mono">{e.source}</span>
              <span className="event-msg">{e.message}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
