// Static per-agent drawer content + local-model routing config.
// Pure data — safe to import in client components (no server-only imports).

export type AgentAction =
  | { kind: "copy"; label: string; value: string }
  | { kind: "open"; label: string; url: string }
  | { kind: "run-safe"; label: string; commandId: string; confirm?: boolean }
  | { kind: "chat-test"; label: string };

export type AgentMeta = {
  id: string;
  tagline: string;
  connectedServices: string[];
  commands: { label: string; command: string }[];
  slashCommands?: string[];
  links: { label: string; url: string }[];
  actions: AgentAction[];
  notes?: string[];
};

export const AGENT_META: Record<string, AgentMeta> = {
  codex: {
    id: "codex",
    tagline: "Plans execution, reviews diffs, gates work before commit.",
    connectedServices: ["Codex CLI", "codex exec runtime"],
    commands: [
      { label: "Final code review", command: "codex exec review" },
      {
        label: "Plan (read-only sandbox)",
        command: 'codex exec -s read-only "draft a plan for X"',
      },
      { label: "Resume last session", command: "codex exec resume --last" },
    ],
    links: [],
    actions: [
      { kind: "copy", label: "Copy review command", value: "codex exec review" },
      { kind: "run-safe", label: "Check Codex version", commandId: "codex.version" },
    ],
  },
  claude: {
    id: "claude",
    tagline: "Operator — turns plans into code, docs, and committed work.",
    connectedServices: ["Claude Code CLI", "GitNexus MCP", "Obsidian vault"],
    commands: [
      { label: "Run full AI-OS workflow", command: "/ai-workflow" },
      { label: "Run a Helix task", command: "/helix" },
      { label: "GitNexus-first coding loop", command: "/code" },
    ],
    slashCommands: ["/ai-workflow", "/helix", "/code", "/research", "/ai-council"],
    links: [],
    actions: [
      { kind: "copy", label: "Copy /ai-workflow", value: "/ai-workflow" },
      { kind: "copy", label: "Copy /helix", value: "/helix" },
    ],
    notes: ["Active workflow state is mock in this demo."],
  },
  gitnexus: {
    id: "gitnexus",
    tagline: "Code-intelligence graph + blast-radius impact analysis.",
    connectedServices: ["GitNexus CLI", "GitNexus MCP server", "ladybugdb index"],
    commands: [
      { label: "Index / re-index the repo", command: "npx gitnexus analyze" },
      { label: "Show repo graph context", command: "npx gitnexus status" },
      {
        label: "Impact (MCP)",
        command: 'gitnexus_impact({ target: "symbol", direction: "upstream" })',
      },
    ],
    links: [],
    actions: [
      { kind: "copy", label: "Copy analyze command", value: "npx gitnexus analyze" },
      {
        kind: "copy",
        label: "Copy repo-graph command",
        value: "npx gitnexus status",
      },
      { kind: "run-safe", label: "Show git status", commandId: "git.status" },
    ],
  },
  openclaw: {
    id: "openclaw",
    tagline: "Local gateway for web/action providers.",
    connectedServices: ["launchd ai.openclaw.gateway", "iMessage provider"],
    commands: [
      { label: "Gateway status", command: "openclaw-local status" },
      { label: "Update the global CLI", command: "openclaw update" },
    ],
    links: [],
    actions: [
      {
        kind: "open",
        label: "Open gateway URL",
        url: "http://127.0.0.1:18789",
      },
      {
        kind: "copy",
        label: "Copy status command",
        value: "openclaw-local status",
      },
    ],
    notes: [
      "iMessage status + owner allowlist cannot be probed from here — shown as mock.",
    ],
  },
  ruflo: {
    id: "ruflo",
    tagline: "Parallel execution swarm — splits a plan across many agents.",
    connectedServices: ["claude-flow runtime"],
    commands: [
      {
        label: "Launch RuFlo CLI",
        command: "node tools/orchestration/ruflo/bin/cli.js",
      },
    ],
    links: [],
    actions: [
      {
        kind: "copy",
        label: "Copy launch command",
        value: "node tools/orchestration/ruflo/bin/cli.js",
      },
    ],
    notes: [
      "Use cases: fan a reviewed plan into parallel subtasks; run independent",
      "file edits concurrently; batch repo-wide refactors. Built but dormant —",
      "no running process in this demo.",
    ],
  },
  octogent: {
    id: "octogent",
    tagline: "Visual control surface for running agents.",
    connectedServices: ["Octogent dashboard build"],
    commands: [
      {
        label: "Run Octogent dashboard",
        command: "node tools/orchestration/octogent-dashboard/dist/server.js",
      },
    ],
    links: [],
    actions: [
      {
        kind: "copy",
        label: "Copy run command",
        value: "node tools/orchestration/octogent-dashboard/dist/server.js",
      },
    ],
    notes: ["Built (v0.1.0) but dormant — not running in this demo."],
  },
  ollama: {
    id: "ollama",
    tagline: "Local LLM runtime — private, offline, no API keys.",
    connectedServices: ["Ollama runtime :11434"],
    commands: [
      { label: "List installed models", command: "ollama list" },
      { label: "Show loaded models", command: "ollama ps" },
      { label: "Run a model", command: "ollama run <model>" },
    ],
    links: [],
    actions: [
      { kind: "chat-test", label: "Run safe test prompt" },
      { kind: "run-safe", label: "List models", commandId: "ollama.list" },
      { kind: "run-safe", label: "Show loaded models", commandId: "ollama.ps" },
    ],
  },
  obsidian: {
    id: "obsidian",
    tagline: "Long-term memory + knowledge graph for the AI OS.",
    connectedServices: ["Obsidian vault", "Obsidian Mind semantic index"],
    commands: [{ label: "Open vault folder", command: "open <vault-path>" }],
    links: [],
    actions: [
      {
        kind: "open",
        label: "Open vault in Obsidian",
        url: "obsidian://open?vault=Obsidian-Vault",
      },
      {
        kind: "open",
        label: "Open AI OS hub note",
        url: "obsidian://open?vault=Obsidian-Vault&file=06%20-%20AI%20Setup%2F00%20-%20AI%20Operating%20System%20Hub",
      },
    ],
  },
};

// Local-model routing — maps a task type to model-name match patterns and a
// short, safe canned prompt used by the "Run safe test prompt" action.
export type ModelRoute = {
  task: string;
  hint: string;
  match: string[];
  canned: string;
};

export const MODEL_ROUTES: ModelRoute[] = [
  {
    task: "Coding",
    hint: "qwen3-coder",
    match: ["coder", "qwen3", "codellama", "deepseek-coder", "starcoder"],
    canned: "Write a one-line TypeScript function that reverses a string.",
  },
  {
    task: "Reasoning",
    hint: "deepseek-r1",
    match: ["deepseek-r1", "-r1", "qwq", "reason", "phi"],
    canned: "In one short sentence, explain why the sky appears blue.",
  },
  {
    task: "Embeddings",
    hint: "nomic-embed-text",
    match: ["embed", "nomic", "bge", "minilm"],
    canned: "AI Command Center dashboard status probe.",
  },
  {
    task: "General",
    hint: "llama / mistral",
    match: ["llama", "mistral", "gemma", "qwen2", "qwen:"],
    canned: 'Reply with exactly this text: "AI Command Center online."',
  },
];
