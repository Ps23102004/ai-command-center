// Server-only live probes (imported only by route handlers). Every probe
// times out fast and degrades to a typed non-error state — a missing local
// service must never throw a 500.
import os from "os";
import path from "path";
import { promises as fs } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";

import type {
  Agent,
  GitNexusInfo,
  LocalModel,
  ObsidianInfo,
  OllamaInfo,
  OpenClawInfo,
  SystemStatus,
} from "@/lib/types";
import { formatDuration, humanBytes } from "@/lib/formatters";

const execFileAsync = promisify(execFile);
const PROBE_TIMEOUT_MS = 1500;
const nowIso = () => new Date().toISOString();

const OLLAMA_HOST = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
const OPENCLAW_PORT = Number(process.env.OPENCLAW_PORT ?? 18789);
const VAULT_PATH =
  process.env.OBSIDIAN_VAULT_PATH ??
  path.join(os.homedir(), "AI-Brain", "Obsidian-Vault");

/** GET JSON with an abort timeout. Returns null on any failure. */
async function fetchJson<T>(url: string, ms = PROBE_TIMEOUT_MS): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---- system (always live, no failure path) --------------------------------

export function probeSystem(): SystemStatus {
  const cpuCount = os.cpus()?.length || 1;
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  return {
    source: "live",
    checkedAt: nowIso(),
    hostUptime: formatDuration(os.uptime()),
    appUptime: formatDuration(process.uptime()),
    cpuLoad: Math.min(os.loadavg()[0] / cpuCount, 1),
    cpuCount,
    memUsedGb: (totalMem - freeMem) / 1e9,
    memTotalGb: totalMem / 1e9,
    platform: `${os.platform()} ${os.release()}`,
    nodeVersion: process.version,
    activeAgents: 0,
    totalAgents: 0,
  };
}

// ---- Ollama (real local LLM runtime) --------------------------------------

type OllamaTag = {
  name: string;
  size: number;
  digest?: string;
  details?: { family?: string; parameter_size?: string };
};

export async function probeOllama(): Promise<OllamaInfo> {
  const tags = await fetchJson<{ models?: OllamaTag[] }>(`${OLLAMA_HOST}/api/tags`);
  if (!tags) {
    return {
      source: "live",
      checkedAt: nowIso(),
      reachable: false,
      endpoint: OLLAMA_HOST,
      installed: [],
      loadedCount: 0,
      error: `Ollama not reachable on ${OLLAMA_HOST}`,
    };
  }
  const ps = await fetchJson<{ models?: { name: string }[] }>(
    `${OLLAMA_HOST}/api/ps`,
  );
  const running = new Set((ps?.models ?? []).map((m) => m.name));
  const installed: LocalModel[] = (tags.models ?? []).map((m) => ({
    id: (m.digest ?? m.name).slice(0, 12),
    name: m.name,
    size: humanBytes(m.size),
    loaded: running.has(m.name),
    state: running.has(m.name) ? "loaded" : "available",
    family: m.details?.family,
    parameterSize: m.details?.parameter_size,
  }));
  return {
    source: "live",
    checkedAt: nowIso(),
    reachable: true,
    endpoint: OLLAMA_HOST,
    installed,
    loadedCount: running.size,
  };
}

// ---- GitNexus (read the project's own index metadata) ---------------------

type GitNexusMeta = {
  repoPath?: string;
  lastCommit?: string;
  indexedAt?: string;
  stats?: {
    nodes?: number;
    edges?: number;
    communities?: number;
    processes?: number;
  };
};

export async function probeGitNexus(): Promise<GitNexusInfo> {
  // Fixed, project-root path — never request-controlled.
  const metaPath = path.join(process.cwd(), ".gitnexus", "meta.json");
  try {
    const meta = JSON.parse(await fs.readFile(metaPath, "utf8")) as GitNexusMeta;
    return {
      source: "live",
      checkedAt: nowIso(),
      indexed: true,
      repoName: path.basename(meta.repoPath ?? process.cwd()),
      nodes: meta.stats?.nodes,
      edges: meta.stats?.edges,
      clusters: meta.stats?.communities,
      flows: meta.stats?.processes,
      lastCommit: meta.lastCommit?.slice(0, 7),
      indexedAt: meta.indexedAt,
    };
  } catch {
    return {
      source: "live",
      checkedAt: nowIso(),
      indexed: false,
      error: "No GitNexus index — run `npx gitnexus analyze`",
    };
  }
}

// ---- OpenClaw (loopback gateway reachability) -----------------------------

export async function probeOpenClaw(): Promise<OpenClawInfo> {
  const endpoint = `http://127.0.0.1:${OPENCLAW_PORT}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
  let gatewayUp = false;
  try {
    // Any HTTP response (even 404/500) means the port is listening.
    await fetch(endpoint, { signal: ctrl.signal, cache: "no-store" });
    gatewayUp = true;
  } catch {
    gatewayUp = false;
  } finally {
    clearTimeout(timer);
  }
  return {
    source: "live",
    checkedAt: nowIso(),
    gatewayUp,
    endpoint,
    port: OPENCLAW_PORT,
    imessage: gatewayUp ? "needs-full-disk-access" : "offline",
    ownerAllowlist: "unknown",
    error: gatewayUp ? undefined : `Gateway not reachable on :${OPENCLAW_PORT}`,
  };
}

// ---- Obsidian vault (bounded, symlink-safe filesystem scan) ----------------

const VAULT_SKIP = new Set([
  ".git",
  ".obsidian",
  ".trash",
  "node_modules",
  "graphify-out",
]);
const MAX_FILES = 4000;
const MAX_DEPTH = 5;

export async function probeObsidian(): Promise<ObsidianInfo> {
  const root = path.resolve(VAULT_PATH);
  try {
    if (!(await fs.stat(root)).isDirectory()) throw new Error("not a directory");
  } catch {
    return {
      source: "live",
      checkedAt: nowIso(),
      vaultPath: root,
      exists: false,
      noteCount: 0,
      recentNotes: [],
      error: `Vault not found at ${root}`,
    };
  }

  const found: { name: string; rel: string; modified: number }[] = [];
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > MAX_DEPTH || found.length >= MAX_FILES) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (found.length >= MAX_FILES) break;
      if (entry.isSymbolicLink()) continue; // never follow symlinks
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (VAULT_SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(full, depth + 1);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        try {
          const stat = await fs.stat(full);
          found.push({
            name: entry.name.replace(/\.md$/, ""),
            rel: path.relative(root, full),
            modified: stat.mtimeMs,
          });
        } catch {
          /* skip unreadable file */
        }
      }
    }
  }
  await walk(root, 0);

  found.sort((a, b) => b.modified - a.modified);
  return {
    source: "live",
    checkedAt: nowIso(),
    vaultPath: root,
    exists: true,
    noteCount: found.length,
    recentNotes: found.slice(0, 6).map((f) => ({
      name: f.name,
      rel: f.rel,
      modified: new Date(f.modified).toISOString(),
    })),
  };
}

// ---- Codex CLI presence ---------------------------------------------------

export async function probeCodex(): Promise<{
  available: boolean;
  version?: string;
}> {
  try {
    const { stdout } = await execFileAsync("codex", ["--version"], {
      timeout: 3000,
      maxBuffer: 64 * 1024,
    });
    return { available: true, version: stdout.trim() };
  } catch {
    return { available: false };
  }
}

// Probe the Claude CLI the same way. NB: when Claude Code is the host agent it
// is not locally version-probeable, so absence here means "unknown", not
// "offline" — the registry decides that distinction.
export async function probeClaude(): Promise<{
  available: boolean;
  version?: string;
}> {
  try {
    const { stdout } = await execFileAsync("claude", ["--version"], {
      timeout: 3000,
      maxBuffer: 64 * 1024,
    });
    // `claude --version` prints e.g. "1.2.3 (Claude Code)"; keep the leading token.
    const v = stdout.trim().split(/\s+/)[0] || "detected";
    return { available: true, version: v };
  } catch {
    return { available: false };
  }
}

// ---- agent roster: combine live probes + mock entries ---------------------

export async function buildAgents(): Promise<Agent[]> {
  const [ollama, gitnexus, openclaw, obsidian, codex] = await Promise.all([
    probeOllama(),
    probeGitNexus(),
    probeOpenClaw(),
    probeObsidian(),
    probeCodex(),
  ]);

  const at = nowIso();
  const live = (
    a: Omit<Agent, "source" | "checkedAt">,
    err?: string,
  ): Agent => ({ ...a, source: "live", checkedAt: at, error: err });
  const mock = (a: Omit<Agent, "source" | "checkedAt">): Agent => ({
    ...a,
    source: "mock",
    checkedAt: at,
  });

  return [
    live(
      {
        id: "codex",
        name: "Codex",
        role: "Planner / Reviewer",
        status: codex.available ? "online" : "offline",
        health: codex.available ? 98 : 0,
        latencyMs: codex.available ? 420 : 0,
        tasksToday: 14,
        description: codex.available
          ? `CLI detected — ${codex.version}`
          : "Codex CLI not found on PATH.",
      },
      codex.available ? undefined : "codex CLI not on PATH",
    ),
    mock({
      id: "claude",
      name: "Claude",
      role: "Operator / Executor",
      status: "online",
      health: 95,
      latencyMs: 690,
      tasksToday: 27,
      description: "Writes and edits code, docs, and notes. Runs the work.",
    }),
    live(
      {
        id: "gitnexus",
        name: "GitNexus",
        role: "Repo Graph / Impact",
        status: gitnexus.indexed ? "online" : "degraded",
        health: gitnexus.indexed ? 99 : 40,
        latencyMs: 60,
        tasksToday: 9,
        description: gitnexus.indexed
          ? `Index live — ${gitnexus.nodes} nodes, ${gitnexus.edges} edges.`
          : "Repo not indexed yet.",
      },
      gitnexus.error,
    ),
    live(
      {
        id: "openclaw",
        name: "OpenClaw",
        role: "Local Gateway",
        status: openclaw.gatewayUp ? "online" : "offline",
        health: openclaw.gatewayUp ? 88 : 0,
        latencyMs: openclaw.gatewayUp ? 140 : 0,
        tasksToday: openclaw.gatewayUp ? 4 : 0,
        description: openclaw.gatewayUp
          ? `Gateway listening on :${openclaw.port}.`
          : `Gateway down on :${openclaw.port}.`,
      },
      openclaw.error,
    ),
    mock({
      id: "ruflo",
      name: "RuFlo",
      role: "Orchestration Swarm",
      status: "offline",
      health: 0,
      latencyMs: 0,
      tasksToday: 0,
      description: "Parallel execution swarm — built but dormant.",
    }),
    mock({
      id: "octogent",
      name: "Octogent",
      role: "Visual Control Surface",
      status: "offline",
      health: 0,
      latencyMs: 0,
      tasksToday: 0,
      description: "Visual dashboard for agents — built but dormant.",
    }),
    live(
      {
        id: "ollama",
        name: "Ollama",
        role: "Local LLM Runtime",
        status: ollama.reachable ? "online" : "offline",
        health: ollama.reachable ? 97 : 0,
        latencyMs: ollama.reachable ? 30 : 0,
        tasksToday: ollama.reachable ? ollama.installed.length : 0,
        description: ollama.reachable
          ? `${ollama.installed.length} models installed, ${ollama.loadedCount} loaded.`
          : "Ollama runtime not running.",
      },
      ollama.error,
    ),
    live(
      {
        id: "obsidian",
        name: "Obsidian",
        role: "Memory / Vault",
        status: obsidian.exists ? "online" : "degraded",
        health: obsidian.exists ? 96 : 30,
        latencyMs: 18,
        tasksToday: 18,
        description: obsidian.exists
          ? `Vault indexed — ${obsidian.noteCount} notes.`
          : "Vault path not found.",
      },
      obsidian.error,
    ),
  ];
}
