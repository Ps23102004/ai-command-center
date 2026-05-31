// Real lifecycle event bus. The engine publishes ExecutionEvents here; the SSE
// route (/api/events) subscribes to broadcast them live, and they are also
// appended to .pulseos/events.jsonl so the Observer feed can replay recent
// history on connect. Server-only.
//
// The EventEmitter is pinned on globalThis so it survives Next dev HMR / route
// module reloads — otherwise a publish from the queue route and a subscribe
// from the events route could land on two different emitter instances.
import path from "path";
import { promises as fs } from "fs";
import { EventEmitter } from "events";
import type { ExecutionEvent } from "@/lib/execution/types";

const EVENTS_DIR = path.join(process.cwd(), ".pulseos");
const EVENTS_FILE = path.join(EVENTS_DIR, "events.jsonl");

type GlobalBus = { __kronosBus?: EventEmitter };
const g = globalThis as unknown as GlobalBus;
const emitter: EventEmitter = g.__kronosBus ?? (g.__kronosBus = new EventEmitter());
emitter.setMaxListeners(100); // many SSE clients may subscribe

let counter = 0;
export function nextEventId(): string {
  counter += 1;
  return `evt_${process.hrtime.bigint().toString(36)}_${counter}`;
}

/** Broadcast an event to live subscribers and append it to the durable log. */
export async function publish(event: ExecutionEvent): Promise<void> {
  emitter.emit("event", event);
  try {
    await fs.mkdir(EVENTS_DIR, { recursive: true });
    await fs.appendFile(EVENTS_FILE, JSON.stringify(event) + "\n", "utf8");
  } catch {
    /* the live broadcast already happened; a failed disk append is non-fatal */
  }
}

export function subscribe(fn: (event: ExecutionEvent) => void): () => void {
  emitter.on("event", fn);
  return () => emitter.off("event", fn);
}

/** Most recent `n` persisted events (oldest→newest) for SSE replay on connect. */
export async function recentEvents(n = 30): Promise<ExecutionEvent[]> {
  let raw: string;
  try {
    raw = await fs.readFile(EVENTS_FILE, "utf8");
  } catch {
    return [];
  }
  const out: ExecutionEvent[] = [];
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try {
      out.push(JSON.parse(t) as ExecutionEvent);
    } catch {
      /* skip corrupt line */
    }
  }
  return out.slice(-n);
}
