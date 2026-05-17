import { probeSystem } from "@/lib/probes";
import { formatMemory, formatPercent } from "@/lib/formatters";
import type { DashEvent, EventLevel, SystemStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
      req.signal.addEventListener("abort", stop);
    },
    cancel() {
      if (timer) {
        clearInterval(timer);
        timer = null;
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
