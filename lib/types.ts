// Shared types for the AI Command Center demo.
// Entity types + API payload wrappers + a unified status->tone map
// so every status (agent, model, workflow, vault) colors consistently.

// ---- Entity status unions -------------------------------------------------

export type AgentStatus = "online" | "busy" | "degraded" | "offline";
export type ModelState = "loaded" | "idle" | "warming" | "offline";
export type RunStatus = "running" | "success" | "failed" | "queued";
export type StepStatus = "pending" | "running" | "success" | "failed";
export type PipelineStatus = "running" | "blocked" | "queued" | "complete";
export type GraphStatus = "indexed" | "syncing" | "stale";

// ---- Entities -------------------------------------------------------------

export type Agent = {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  latencyMs: number;
  tasksToday: number;
  health: number; // 0-100
  description: string;
};

export type LocalModel = {
  id: string;
  name: string;
  size: string;
  state: ModelState;
  tokensPerSecond: number;
  contextWindow: number;
};

export type VaultStatus = {
  notesCount: number;
  lastSync: string; // ISO timestamp
  indexedFolders: string[];
  graphStatus: GraphStatus;
  embeddingsCount: number;
};

export type WorkflowStep = {
  name: string;
  tool: string;
  status: StepStatus;
};

export type WorkflowRun = {
  id: string;
  name: string;
  status: RunStatus;
  startedAt: string; // ISO timestamp
  durationSec: number;
  steps: WorkflowStep[];
};

export type Pipeline = {
  id: string;
  name: string;
  owner: string;
  progress: number; // 0-100
  status: PipelineStatus;
  currentStep: string;
};

export type SystemStatus = {
  uptime: string;
  environment: "local-demo";
  cpuLoad: number; // 0-1
  memoryUsedGb: number;
  memoryTotalGb: number;
  activeAgents: number;
  queuedTasks: number;
};

// ---- API payload wrappers -------------------------------------------------

export type AgentsResponse = { agents: Agent[] };
export type ModelsResponse = { models: LocalModel[] };
export type VaultResponse = { vault: VaultStatus };
export type WorkflowsResponse = {
  recentRuns: WorkflowRun[];
  activePipelines: Pipeline[];
};
export type SystemResponse = { system: SystemStatus };

// ---- Unified status tone --------------------------------------------------

// Every visual status collapses to one of five tones for consistent coloring.
export type StatusTone = "good" | "active" | "warn" | "bad" | "idle";

const TONE_MAP: Record<string, StatusTone> = {
  // good (green)
  online: "good",
  loaded: "good",
  success: "good",
  complete: "good",
  indexed: "good",
  // active (cyan)
  busy: "active",
  running: "active",
  syncing: "active",
  warming: "active",
  // warn (amber)
  degraded: "warn",
  queued: "warn",
  pending: "warn",
  blocked: "warn",
  stale: "warn",
  // bad (red)
  failed: "bad",
  // idle (grey)
  offline: "idle",
  idle: "idle",
};

export function toneForStatus(status: string): StatusTone {
  return TONE_MAP[status.toLowerCase()] ?? "idle";
}
