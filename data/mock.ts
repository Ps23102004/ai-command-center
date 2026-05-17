// Single source of truth for demo data.
// Imported by both the API route handlers AND app/page.tsx so the two never drift.
// Timestamps are computed relative to module load so "x ago" labels stay believable.

import type {
  Agent,
  LocalModel,
  Pipeline,
  SystemStatus,
  VaultStatus,
  WorkflowRun,
} from "@/lib/types";

const NOW = Date.now();
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

// ---- AI OS agents ---------------------------------------------------------
// Deliberately varied: online / busy / degraded / offline so the UI shows
// every status tone. RuFlo + Octogent are "future" tools -> offline.

export const agents: Agent[] = [
  {
    id: "codex",
    name: "Codex",
    role: "Planner / Reviewer",
    status: "online",
    latencyMs: 412,
    tasksToday: 14,
    health: 98,
    description: "Builds execution plans and reviews diffs before commit.",
  },
  {
    id: "claude",
    name: "Claude",
    role: "Operator / Executor",
    status: "busy",
    latencyMs: 690,
    tasksToday: 27,
    health: 95,
    description: "Writes and edits code, docs, and notes. Runs the work.",
  },
  {
    id: "gitnexus",
    name: "GitNexus",
    role: "Repo Graph / Impact",
    status: "online",
    latencyMs: 88,
    tasksToday: 9,
    health: 99,
    description: "Code intelligence graph + blast-radius impact analysis.",
  },
  {
    id: "openclaw",
    name: "OpenClaw",
    role: "Local Gateway",
    status: "degraded",
    latencyMs: 1840,
    tasksToday: 4,
    health: 61,
    description: "Local model gateway — elevated latency, one route flaky.",
  },
  {
    id: "ruflo",
    name: "RuFlo",
    role: "Orchestration Swarm",
    status: "offline",
    latencyMs: 0,
    tasksToday: 0,
    health: 0,
    description: "Parallel execution swarm — not yet deployed (planned).",
  },
  {
    id: "octogent",
    name: "Octogent",
    role: "Visual Control Surface",
    status: "offline",
    latencyMs: 0,
    tasksToday: 0,
    health: 0,
    description: "Visual dashboard for running agents — planned tool.",
  },
  {
    id: "ollama",
    name: "Ollama",
    role: "Local LLM Runtime",
    status: "online",
    latencyMs: 35,
    tasksToday: 31,
    health: 97,
    description: "Runs local models for private, offline, no-key routing.",
  },
  {
    id: "obsidian",
    name: "Obsidian",
    role: "Memory / Vault",
    status: "online",
    latencyMs: 22,
    tasksToday: 18,
    health: 96,
    description: "Long-term memory + knowledge graph for the AI OS.",
  },
];

// ---- Local models (Ollama) ------------------------------------------------

export const models: LocalModel[] = [
  {
    id: "llama31-8b",
    name: "llama3.1:8b",
    size: "4.7 GB",
    state: "loaded",
    tokensPerSecond: 62,
    contextWindow: 131072,
  },
  {
    id: "qwen25-coder-7b",
    name: "qwen2.5-coder:7b",
    size: "4.4 GB",
    state: "loaded",
    tokensPerSecond: 58,
    contextWindow: 32768,
  },
  {
    id: "mistral-7b",
    name: "mistral:7b",
    size: "4.1 GB",
    state: "warming",
    tokensPerSecond: 0,
    contextWindow: 32768,
  },
  {
    id: "phi3-mini",
    name: "phi3:mini",
    size: "2.2 GB",
    state: "idle",
    tokensPerSecond: 0,
    contextWindow: 4096,
  },
  {
    id: "nomic-embed",
    name: "nomic-embed-text",
    size: "274 MB",
    state: "loaded",
    tokensPerSecond: 0,
    contextWindow: 8192,
  },
  {
    id: "deepseek-r1-14b",
    name: "deepseek-r1:14b",
    size: "9.0 GB",
    state: "offline",
    tokensPerSecond: 0,
    contextWindow: 65536,
  },
];

// ---- Obsidian vault status ------------------------------------------------

export const vault: VaultStatus = {
  notesCount: 1284,
  lastSync: minutesAgo(6),
  indexedFolders: [
    "06 - AI Setup",
    "04 - Project Helix",
    "02 - Research",
    "01 - Daily Notes",
    "03 - University",
  ],
  graphStatus: "syncing",
  embeddingsCount: 18452,
};

// ---- GitNexus / Helix workflow runs ---------------------------------------

export const recentRuns: WorkflowRun[] = [
  {
    id: "run-helix-sol",
    name: "Helix [sol] — feature build",
    status: "success",
    startedAt: minutesAgo(48),
    durationSec: 372,
    steps: [
      { name: "Plan", tool: "Codex", status: "success" },
      { name: "Impact scan", tool: "GitNexus", status: "success" },
      { name: "Implement", tool: "Claude", status: "success" },
      { name: "Review", tool: "Codex", status: "success" },
    ],
  },
  {
    id: "run-gitnexus-scan",
    name: "GitNexus — impact scan: ai-command-center",
    status: "running",
    startedAt: minutesAgo(3),
    durationSec: 164,
    steps: [
      { name: "Index repo", tool: "GitNexus", status: "success" },
      { name: "Build graph", tool: "GitNexus", status: "success" },
      { name: "Blast radius", tool: "GitNexus", status: "running" },
      { name: "Report", tool: "Claude", status: "pending" },
    ],
  },
  {
    id: "run-research-ingest",
    name: "Research ingest -> Obsidian",
    status: "success",
    startedAt: minutesAgo(132),
    durationSec: 540,
    steps: [
      { name: "Gather sources", tool: "Webclaw", status: "success" },
      { name: "Synthesize", tool: "Codex", status: "success" },
      { name: "Store note", tool: "Obsidian", status: "success" },
    ],
  },
  {
    id: "run-council",
    name: "AI Council — deliberation",
    status: "failed",
    startedAt: minutesAgo(86),
    durationSec: 211,
    steps: [
      { name: "Frame decision", tool: "Codex", status: "success" },
      { name: "Local routing", tool: "OpenClaw", status: "failed" },
      { name: "Synthesize", tool: "Claude", status: "pending" },
    ],
  },
  {
    id: "run-ruflo-split",
    name: "RuFlo — swarm task split",
    status: "queued",
    startedAt: minutesAgo(1),
    durationSec: 0,
    steps: [
      { name: "Plan split", tool: "Codex", status: "pending" },
      { name: "Fan out", tool: "RuFlo", status: "pending" },
    ],
  },
];

// ---- Active pipelines -----------------------------------------------------

export const activePipelines: Pipeline[] = [
  {
    id: "pipe-helix-f2p",
    name: "Helix [f2p] — milestone build",
    owner: "Codex",
    progress: 62,
    status: "running",
    currentStep: "Codex review of diff",
  },
  {
    id: "pipe-reindex",
    name: "Repo graph reindex",
    owner: "GitNexus",
    progress: 88,
    status: "running",
    currentStep: "Resolving relationships",
  },
  {
    id: "pipe-embeddings",
    name: "Vault embeddings refresh",
    owner: "Obsidian",
    progress: 41,
    status: "blocked",
    currentStep: "Waiting on OpenClaw gateway",
  },
  {
    id: "pipe-content",
    name: "Content pipeline — draft",
    owner: "Claude",
    progress: 0,
    status: "queued",
    currentStep: "Queued behind Helix build",
  },
];

// ---- System summary -------------------------------------------------------

export const system: SystemStatus = {
  uptime: "3d 14h 22m",
  environment: "local-demo",
  cpuLoad: 0.34,
  memoryUsedGb: 11.2,
  memoryTotalGb: 32,
  activeAgents: agents.filter((a) => a.status !== "offline").length,
  queuedTasks: 7,
};
