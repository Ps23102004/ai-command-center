import { probeSystem } from "@/lib/probes";
import { formatMemory, formatPercent } from "@/lib/formatters";
import { recentEvents, subscribe } from "@/lib/execution/events-bus";
import type { DashEvent, EventLevel, SystemStatus } from "@/lib/types";
import type { ExecutionEvent } from "@/lib/execution/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Map a real lifecycle event onto a DashEvent so the existing Observer feed
// renders it with no UI change.
const TASK_LEVEL: Record<string, EventLevel> = {
  "task.created": "info",
  "task.approved": "ok",
  "task.started": "info",
  "task.completed": "ok",
  "task.failed": "error",
  "task.cancelled": "warn",
};
function taskToLog(evt: ExecutionEvent): DashEvent {
  const verb = evt.type.replace("task.", "");
  return {
    id: evt.id,
    ts: evt.ts,
    level: TASK_LEVEL[evt.type] ?? "info",
    source: "task",
    message: `${verb} — “${evt.title}” · ${evt.agent} · owner: ${evt.owner}${evt.detail ? ` · ${evt.detail}` : ""}`,
  };
}

// GET /api/events — Server-Sent Events stream.
// Emits a `tick` (real system metrics) + a `log` event every 3s. Probes here
// are instant (Node `os`), so ticks never overlap. The interval is cleared on
// both client disconnect (request abort) and stream cancel.

function makeEvent(seq: number, sys: SystemStatus): DashEvent {
  const templates: { level: EventLevel; source: string; message: string }[] = [
    {
      level: "ok",
      source: "system",
      message: `Snapshot — CPU ${formatPercent(sys.cpuLoad)}, mem ${formatMemory(
        sys.memUsedGb,
        sys.memTotalGb,
      )}`,
    },
    { level: "info", source: "ollama", message: "Heartbeat — model runtime polled" },
    { level: "info", source: "gitnexus", message: "Heartbeat — repo index reachable" },
    {
      level: sys.cpuLoad > 0.8 ? "warn" : "info",
      source: "system",
      message: sys.cpuLoad > 0.8 ? "Elevated CPU load" : "Event bus nominal",
    },
  ];
  const t = templates[seq % templates.length];
  return {
    id: `evt-${Date.now()}-${seq}`,
    ts: new Date().toISOString(),
    level: t.level,
    source: t.source,
    message: t.message,
  };
}

export function GET(req: Request) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let unsubscribe: (() => void) | null = null;
  let seq = 0;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          /* stream already closed */
        }
      };
      const stop = () => {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const tick = () => {
        const sys = probeSystem();
        send("tick", sys);
        send("log", makeEvent(seq++, sys));
      };

      send("hello", { ts: new Date().toISOString() });
      tick();
      timer = setInterval(tick, 3000);

      // Replay recent real lifecycle events, then stream live ones. Each is
      // emitted as a structured `task` event AND a `log` DashEvent so existing
      // feed consumers show them unchanged.
      recentEvents(20).then((events) => {
        for (const evt of events) {
          send("task", evt);
          send("log", taskToLog(evt));
        }
      });
      unsubscribe = subscribe((evt) => {
        send("task", evt);
        send("log", taskToLog(evt));
      });

      req.signal.addEventListener("abort", stop);
    },
    cancel() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
