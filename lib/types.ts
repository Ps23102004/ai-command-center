// Shared types — AI Command Center v2 (interactive real-time dashboard).
// Every probed status carries a `Probe` base so the UI can show LIVE vs MOCK
// and when it was last checked, and degrade gracefully instead of throwing.

export type Source = "live" | "mock";

/** Base shape shared by every probed status payload. */
export type Probe = {
  source: Source;
  checkedAt: string; // ISO timestamp
  error?: string; // present when a live probe degraded
};

// ---- status unions --------------------------------------------------------

export type AgentStatus = "online" | "busy" | "degraded" | "offline";
export type ModelState = "loaded" | "available" | "offline";
export type RunStatus = "running" | "success" | "failed" | "queued";
export type StepStatus = "pending" | "running" | "success" | "failed";
export type PipelineStatus = "running" | "blocked" | "queued" | "complete";

// ---- agents ---------------------------------------------------------------

export type Agent = Probe & {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  health: number; // 0-100
  latencyMs: number;
  tasksToday: number;
  description: string;
};

export type AgentsResponse = { agents: Agent[] };

// ---- local models (Ollama) ------------------------------------------------

export type LocalModel = {
  id: string;
  name: string;
  size: string;
  state: ModelState;
  loaded: boolean;
  family?: string;
  parameterSize?: string;
};

export type OllamaInfo = Probe & {
  reachable: boolean;
  endpoint: string;
  installed: LocalModel[];
  loadedCount: number;
};

// ---- GitNexus -------------------------------------------------------------

export type GitNexusInfo = Probe & {
  indexed: boolean;
  repoName?: string;
  nodes?: number;
  edges?: number;
  clusters?: number;
  flows?: number;
  lastCommit?: string;
  indexedAt?: string;
};

// ---- OpenClaw -------------------------------------------------------------

export type OpenClawInfo = Probe & {
  gatewayUp: boolean;
  endpoint: string;
  port: number;
  // sub-states cannot be probed from here — mock, flagged in the UI.
  imessage: "unknown" | "needs-full-disk-access" | "offline";
  ownerAllowlist: "unknown" | "configured";
};

// ---- Obsidian -------------------------------------------------------------

export type RecentNote = { name: string; rel: string; modified: string };

export type ObsidianInfo = Probe & {
  vaultPath: string;
  exists: boolean;
  noteCount: number;
  recentNotes: RecentNote[];
};

// ---- system ---------------------------------------------------------------

export type SystemStatus = Probe & {
  hostUptime: string;
  appUptime: string;
  cpuLoad: number; // 0-1
  cpuCount: number;
  memUsedGb: number;
  memTotalGb: number;
  platform: string;
  nodeVersion: string;
  activeAgents: number;
  totalAgents: number;
};

// ---- live event feed ------------------------------------------------------

export type EventLevel = "info" | "ok" | "warn" | "error";

export type DashEvent = {
  id: string;
  ts: string;
  level: EventLevel;
  source: string;
  message: string;
};

// ---- mock workflow data ---------------------------------------------------

export type WorkflowStep = { name: string; tool: string; status: StepStatus };

export type WorkflowRun = {
  id: string;
  name: string;
  status: RunStatus;
  startedAt: string;
  durationSec: number;
  steps: WorkflowStep[];
};

export type Pipeline = {
  id: string;
  name: string;
  owner: string;
  progress: number;
  status: PipelineStatus;
  currentStep: string;
};

// ---- unified status tone --------------------------------------------------

export type StatusTone = "good" | "active" | "warn" | "bad" | "idle";

const TONE_MAP: Record<string, StatusTone> = {
  online: "good",
  loaded: "good",
  success: "good",
  complete: "good",
  indexed: "good",
  ok: "good",
  up: "good",
  busy: "active",
  running: "active",
  syncing: "active",
  warming: "active",
  info: "active",
  degraded: "warn",
  queued: "warn",
  pending: "warn",
  blocked: "warn",
  stale: "warn",
  available: "warn",
  warn: "warn",
  failed: "bad",
  error: "bad",
  "needs-full-disk-access": "warn",
  offline: "idle",
  idle: "idle",
  unknown: "idle",
};

export function toneForStatus(status: string): StatusTone {
  return TONE_MAP[status.toLowerCase()] ?? "idle";
}

// ---- staging queue (real, non-executing) ----------------------------------
// Instructions are STAGED to an append-only log and gated by a human. KRONOS
// never executes them — every item carries an honest handoff label and the
// API derives `sensitive` server-side (the client value is ignored).

export type StagedStatus = "staged" | "approved" | "rejected";

export type StagedItem = {
  id: string;
  verb: string; // hierarchical: <role>.<child>.<verb>
  role: string;
  child: string;
  title: string;
  handoff: string; // honest "staged only" label — what would happen, by whom
  sensitive: boolean; // server-derived from the registry
  status: StagedStatus;
  createdAt: string; // ISO
};

export type QueueResponse = Probe & { items: StagedItem[] };
