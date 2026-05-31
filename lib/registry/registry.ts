// Capability Registry — server-only. Runs every provider's real probe and maps
// the result to one of the five honest status levels. This is the ONLY place
// that decides whether something is connected/available, so the System page,
// the Settings page, and the execution adapters never disagree.
import {
  probeClaude,
  probeCodex,
  probeGitNexus,
  probeObsidian,
  probeOllama,
  probeOpenClaw,
} from "@/lib/probes";
import type { CapabilityProvider, CapabilityStatus } from "@/lib/registry/types";

const nowIso = () => new Date().toISOString();

// Declared capabilities are stable metadata (what a provider CAN do); status is
// probed live. The two are kept separate on purpose — we never infer one from
// the other.
export const CAPABILITIES: Record<string, { label: string; kind: "agent" | "tool"; capabilities: string[] }> = {
  manual: { label: "Manual / Human", kind: "agent", capabilities: ["approval", "manual execution", "judgment"] },
  claude: { label: "Claude", kind: "agent", capabilities: ["coding", "editing", "implementation"] },
  codex: { label: "Codex", kind: "agent", capabilities: ["planning", "review", "reasoning"] },
  "local-llm": { label: "Local LLM (Ollama)", kind: "agent", capabilities: ["local inference", "coding", "embeddings"] },
  gitnexus: { label: "GitNexus", kind: "tool", capabilities: ["dependency graph", "impact analysis"] },
  obsidian: { label: "Obsidian", kind: "tool", capabilities: ["memory", "notes", "knowledge"] },
  openclaw: { label: "OpenClaw", kind: "tool", capabilities: ["gateway", "messaging"] },
  ruflo: { label: "RuFlo", kind: "tool", capabilities: ["orchestration", "fan-out"] },
  octogent: { label: "Octogent", kind: "tool", capabilities: ["control surface", "dashboard"] },
};

function provider(
  id: string,
  status: CapabilityStatus,
  detail: string,
  opts: { version?: string; configured: boolean },
): CapabilityProvider {
  const meta = CAPABILITIES[id];
  return {
    id,
    label: meta.label,
    kind: meta.kind,
    status,
    version: opts.version,
    capabilities: meta.capabilities,
    detail,
    configured: opts.configured,
    lastCheckedAt: nowIso(),
  };
}

// Short-TTL cache. Probing spawns version checks + network calls, so we avoid
// re-running them on bursts (e.g. an engine.start availability check that lands
// just after a /system page load). `force` bypasses the cache so an explicit
// "Re-check" or the /api/registry endpoint always sees fresh truth.
let cache: { at: number; providers: CapabilityProvider[] } | null = null;
const TTL_MS = 5000;

/** Probe every provider in parallel and return the honest registry snapshot. */
export async function buildRegistry(force = false): Promise<CapabilityProvider[]> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.providers;
  const [codex, claude, ollama, gitnexus, obsidian, openclaw] = await Promise.all([
    probeCodex(),
    probeClaude(),
    probeOllama(),
    probeGitNexus(),
    probeObsidian(),
    probeOpenClaw(),
  ]);

  const providers: CapabilityProvider[] = [
    // Manual is the only always-on agent — a human is always present.
    provider("manual", "connected", "Operator present — drives staging, approval, and manual execution.", { configured: true }),

    claude.available
      ? provider("claude", "available", `Claude CLI detected (${claude.version}).`, { version: claude.version, configured: true })
      : provider("claude", "unknown", "No local Claude CLI to probe — Claude Code may be the host agent, but it is not locally verifiable.", { configured: true }),

    codex.available
      ? provider("codex", "available", `Codex CLI installed (${codex.version}).`, { version: codex.version, configured: true })
      : provider("codex", "not-configured", "Codex CLI not found on PATH — `npm i -g @openai/codex`.", { configured: false }),

    ollama.reachable
      ? provider("local-llm", "connected", `Ollama serving ${ollama.installed.length} model(s), ${ollama.loadedCount} loaded — ${ollama.endpoint}.`, { configured: true })
      : provider("local-llm", "unavailable", ollama.error ?? "Ollama not reachable — run `ollama serve`.", { configured: true }),

    gitnexus.indexed
      ? provider("gitnexus", "available", `Index present — ${gitnexus.nodes ?? "?"} symbols, ${gitnexus.edges ?? "?"} relationships.`, { configured: true })
      : provider("gitnexus", "not-configured", gitnexus.error ?? "No GitNexus index.", { configured: false }),

    obsidian.exists
      ? provider("obsidian", "connected", `Vault on disk — ${obsidian.noteCount} notes.`, { configured: true })
      : provider("obsidian", "not-configured", "Vault path not found — set OBSIDIAN_VAULT_PATH.", { configured: false }),

    openclaw.gatewayUp
      ? provider("openclaw", "connected", `Gateway reachable on :${openclaw.port}.`, { configured: true })
      : provider("openclaw", "unavailable", openclaw.error ?? "Gateway not reachable.", { configured: true }),

    // No probe path — honest "not-configured" rather than a faked status.
    provider("ruflo", "not-configured", "No execution bridge configured — dormant.", { configured: false }),
    provider("octogent", "not-configured", "Control surface built but not running — dormant.", { configured: false }),
  ];

  cache = { at: Date.now(), providers };
  return providers;
}

/** Look up one provider's live status (used by the execution adapters). */
export async function providerStatus(id: string): Promise<CapabilityProvider | undefined> {
  const all = await buildRegistry();
  return all.find((p) => p.id === id);
}
