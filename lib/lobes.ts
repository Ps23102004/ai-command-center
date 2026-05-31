// The locked 7-lobe role tree (PulseOS ADR-2026-05-22 "Kronos Brand + 7-Role
// Tree"). Pure data — safe to import in client components. Each lobe is a brain
// region with child models/tools. `reality` drives the truthfulness badge:
//   real      — backed by a live probe / installed model
//   simulated — built but dormant; shown gated, NEVER "active"
//   gate      — a policy/human checkpoint, not a runtime
//
// `match` lets the UI bind a child to a live Ollama model name (substring),
// so the brain lights up only for models that are actually installed.

export type LobeReality = "real" | "simulated" | "gate";
export type ChildKind = "model" | "tool" | "human";

export type LobeChild = {
  label: string;
  kind: ChildKind;
  match?: string; // substring matched against installed Ollama model names
  hint?: string; // short routing note
};

export type Lobe = {
  id: string;
  name: string;
  region: string; // brain region
  token: string; // CSS custom property name for this lobe's neon color
  tagline: string;
  reality: LobeReality;
  /** which live probe backs this lobe's "online" state, if any */
  probe?: "ollama" | "gitnexus" | "obsidian" | "openclaw" | "codex";
  children: LobeChild[];
};

export const LOBES: Lobe[] = [
  {
    id: "planner",
    name: "Planner",
    region: "Frontal Cortex",
    token: "--lobe-planner",
    tagline: "Frames the task and drafts the plan before any code is written.",
    reality: "real",
    probe: "codex",
    children: [
      { label: "Codex CLI", kind: "tool", hint: "planner / reviewer" },
      { label: "Claude", kind: "tool", hint: "plan synthesis" },
      { label: "qwq:32b", kind: "model", match: "qwq", hint: "local planning" },
      { label: "qwen3.6:35b", kind: "model", match: "qwen3.6:35b", hint: "local fallback" },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    region: "Motor Cortex",
    token: "--lobe-coder",
    tagline: "Turns the plan into code; GitNexus maps the blast radius first.",
    reality: "real",
    probe: "ollama",
    children: [
      { label: "qwen3-coder:30b", kind: "model", match: "qwen3-coder", hint: "primary local coder" },
      { label: "Claude Code", kind: "tool", hint: "executor" },
      { label: "GitNexus", kind: "tool", hint: "impact / call graph" },
      { label: "qwen3.6:27b", kind: "model", match: "qwen3.6:27b", hint: "secondary" },
    ],
  },
  {
    id: "critic",
    name: "Critic",
    region: "Prefrontal Cortex",
    token: "--lobe-critic",
    tagline: "Reviews the diff, reasons about correctness, blocks bad work.",
    reality: "real",
    probe: "ollama",
    children: [
      { label: "deepseek-r1:32b", kind: "model", match: "deepseek-r1", hint: "local reasoning" },
      { label: "Codex Review", kind: "tool", hint: "final review" },
      { label: "qwq:32b", kind: "model", match: "qwq", hint: "critique" },
      { label: "deepseek-coder:33b", kind: "model", match: "deepseek-coder", hint: "code critique" },
    ],
  },
  {
    id: "memory",
    name: "Memory",
    region: "Hippocampus",
    token: "--lobe-memory",
    tagline: "Stores decisions and learned fixes; embeds the vault for recall.",
    reality: "real",
    probe: "obsidian",
    children: [
      { label: "Obsidian vault", kind: "tool", hint: "decisions log" },
      { label: "nomic-embed-text", kind: "model", match: "nomic-embed", hint: "embeddings" },
    ],
  },
  {
    id: "summarizer",
    name: "Summarizer",
    region: "Temporal Lobe",
    token: "--lobe-summarizer",
    tagline: "Lightweight local summaries and helper passes.",
    reality: "simulated",
    probe: "ollama",
    children: [
      { label: "gemma4:31b", kind: "model", match: "gemma4:31b", hint: "summaries" },
      { label: "gemma4:26b", kind: "model", match: "gemma4:26b", hint: "helper" },
    ],
  },
  {
    id: "orchestrator",
    name: "Orchestrator",
    region: "Cerebellum",
    token: "--lobe-orchestrator",
    tagline: "Would coordinate parallel agents — built but dormant (no bridge).",
    reality: "simulated",
    probe: "openclaw",
    children: [
      { label: "RuFlo", kind: "tool", hint: "swarm — dormant" },
      { label: "OpenClaw", kind: "tool", hint: "local gateway" },
      { label: "Octogent", kind: "tool", hint: "control surface — dormant" },
    ],
  },
  {
    id: "gate",
    name: "Approval Gate",
    region: "Amygdala",
    token: "--lobe-gate",
    tagline: "Human checkpoint — staged work waits here. Nothing auto-executes.",
    reality: "gate",
    children: [
      { label: "Policy", kind: "tool", hint: "forbidden-key sweep" },
      { label: "Allowlist", kind: "tool", hint: "read-only commands" },
      { label: "Human", kind: "human", hint: "you approve / reject" },
    ],
  },
];

export function lobeById(id: string): Lobe | undefined {
  return LOBES.find((l) => l.id === id);
}

/** Pipeline order shown in the cockpit strip (left → right). */
export const PIPELINE: { id: string; label: string; note?: string }[] = [
  { id: "user", label: "User task" },
  { id: "planner", label: "Planner", note: "Codex / Claude plan" },
  { id: "coder", label: "Coder", note: "GitNexus maps impact" },
  { id: "critic", label: "Critic", note: "review the diff" },
  { id: "memory", label: "Memory", note: "store decision" },
  { id: "gate", label: "Approval", note: "human gate" },
  { id: "staged", label: "Staged", note: "PulseOS queue" },
];
