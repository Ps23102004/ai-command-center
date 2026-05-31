// Agent runtime adapters. An adapter is the seam between the cockpit and a real
// runner. In Phase 1 NONE auto-run (`canAutoRun: false`) — the Manual adapter is
// the only real executor (a human drives it), and the others report honest
// availability + format a handoff string.
//
// FUTURE-READY (Req 7): to connect Claude Code / Codex CLI / a local model / a
// tool later, implement the optional run/poll/cancel contract and flip
// canAutoRun. The engine calls adapters polymorphically, so the cockpit, the
// APIs, and the persistence layer do not change.
import { providerStatus } from "@/lib/registry/registry";
import { isUsable, type CapabilityStatus } from "@/lib/registry/types";
import type { AgentKind, Execution } from "@/lib/execution/types";

export type Availability = {
  status: CapabilityStatus;
  usable: boolean;
  detail: string;
  version?: string;
};

export interface AgentAdapter {
  kind: AgentKind;
  label: string;
  /** Capability-registry provider id this adapter's availability comes from. */
  providerId: string;
  /** Phase 1: always false. A real runner sets this true once implemented. */
  canAutoRun: boolean;
  /** Honest availability, read live from the capability registry. */
  availability(): Promise<Availability>;
  /** What WOULD happen for this execution — staged-only, no execution. */
  handoff(exec: Execution): string;
  // Reserved future runner contract (intentionally unused in Phase 1):
  //   start?(exec): Promise<void>;
  //   poll?(exec): Promise<ExecutionStatus>;
  //   cancel?(exec): Promise<void>;
}

async function availabilityFrom(providerId: string): Promise<Availability> {
  const p = await providerStatus(providerId);
  if (!p) return { status: "unknown", usable: false, detail: "No registry entry." };
  return { status: p.status, usable: isUsable(p.status), detail: p.detail, version: p.version };
}

const manual: AgentAdapter = {
  kind: "manual",
  label: "Manual / Human",
  providerId: "manual",
  canAutoRun: false,
  // The operator is always present, so Manual is statically Connected. This is
  // also the hot path for engine.start() — answering without building the whole
  // registry avoids spawning the codex/claude version probes on every start.
  availability: async () => ({
    status: "connected",
    usable: true,
    detail: "Operator present — manual execution is always available.",
  }),
  handoff: () => "Operator-driven — start it, do the work yourself, then mark it complete or failed.",
};

const claude: AgentAdapter = {
  kind: "claude",
  label: "Claude",
  providerId: "claude",
  canAutoRun: false,
  availability: () => availabilityFrom("claude"),
  handoff: (e) => `Run in Claude Code — “${e.title}”. KRONOS will not auto-run it.`,
};

const codex: AgentAdapter = {
  kind: "codex",
  label: "Codex",
  providerId: "codex",
  canAutoRun: false,
  availability: () => availabilityFrom("codex"),
  handoff: (e) => `Run \`codex exec\` in a terminal for “${e.title}”. Staged only.`,
};

const localLlm: AgentAdapter = {
  kind: "local-llm",
  label: "Local LLM (Ollama)",
  providerId: "local-llm",
  canAutoRun: false,
  availability: () => availabilityFrom("local-llm"),
  handoff: (e) => `Hand off to a local Ollama model for “${e.title}”. No auto-run bridge yet.`,
};

const ADAPTERS: Record<AgentKind, AgentAdapter> = {
  manual,
  claude,
  codex,
  "local-llm": localLlm,
};

export function adapterFor(kind: AgentKind): AgentAdapter {
  return ADAPTERS[kind] ?? manual;
}

export function allAdapters(): AgentAdapter[] {
  return Object.values(ADAPTERS);
}

// Derive the assigned agent from the staged verb's child (the model/tool the
// instruction names). Anything we cannot map to a real runtime falls back to
// `manual` — which is honest: a human handles dormant tools.
export function deriveAgent(child: string): AgentKind {
  const c = child.toLowerCase();
  if (c.includes("claude")) return "claude";
  if (c.includes("codex")) return "codex";
  if (/(qwen|deepseek|gemma|qwq|llama|mistral|nomic|phi|ollama|embed)/.test(c)) return "local-llm";
  return "manual";
}
