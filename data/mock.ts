// Mock data — only the parts with no live source.
// Live data (agents, models, system, GitNexus, OpenClaw, Obsidian) is probed
// in lib/probes.ts. Workflow runs + pipelines have no real backend, so they
// stay mock and are clearly tagged MOCK in the UI.

import type { Pipeline, WorkflowRun } from "@/lib/types";

const NOW = Date.now();
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();

// ---- Claude active workflow state (mock) ----------------------------------

export const claudeWorkflow = {
  active: "/ai-workflow — repo task",
  stage: "Codex review of diff",
  startedAt: minutesAgo(12),
  stepsDone: 4,
  stepsTotal: 6,
};

// ---- GitNexus / Helix workflow runs (mock) --------------------------------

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
    name: "GitNexus — impact scan",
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

// ---- active pipelines (mock) ----------------------------------------------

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
