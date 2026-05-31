// Capability Registry types — the single source of truth for what each agent /
// tool can do and whether it is actually reachable RIGHT NOW.
//
// HONESTY CONTRACT
//   A provider is only ever `connected` or `available` if a real probe just
//   succeeded. No status is ever assumed. `unknown` means "we have no way to
//   check from here" (e.g. Claude Code running as the host agent), and
//   `not-configured` means "never set up / not installed". This is the single
//   enforcement point for "no simulated connections" (Req 4 / Req 6).

// Five honest status levels (Req 3).
export type CapabilityStatus =
  | "connected" // live persistent service reachable now (Ollama serving, vault on disk, gateway up)
  | "available" // installed/detected CLI usable on demand (Codex --version, Claude CLI, GitNexus index)
  | "unavailable" // configured/expected but the probe failed right now (service down, port closed)
  | "unknown" // no probe path exists — cannot determine
  | "not-configured"; // never set up / not installed / no endpoint

export type ProviderKind = "agent" | "tool";

export type CapabilityProvider = {
  id: string;
  label: string;
  kind: ProviderKind; // agent = can own executions; tool = capability only (Phase 1)
  status: CapabilityStatus;
  version?: string; // probed version string when known ("0.133.0", "detected")
  capabilities: string[]; // declared, stable — what this provider can do
  detail: string; // one honest line about the current status
  configured: boolean; // is an endpoint/path/binary even expected?
  lastCheckedAt: string; // ISO — when the probe that produced `status` ran
};

export type RegistryResponse = {
  source: "live";
  checkedAt: string;
  providers: CapabilityProvider[];
};

// UI tone per status — maps onto the existing tone classes in globals.css.
const STATUS_TONE: Record<CapabilityStatus, "good" | "active" | "warn" | "bad" | "idle"> = {
  connected: "good",
  available: "active",
  unavailable: "warn",
  unknown: "idle",
  "not-configured": "idle",
};

export function statusTone(status: CapabilityStatus) {
  return STATUS_TONE[status];
}

const STATUS_LABEL: Record<CapabilityStatus, string> = {
  connected: "Connected",
  available: "Available",
  unavailable: "Unavailable",
  unknown: "Unknown",
  "not-configured": "Not Configured",
};

export function statusLabel(status: CapabilityStatus) {
  return STATUS_LABEL[status];
}

// Can this provider actually be assigned/started right now? Only when a real
// probe confirmed it is reachable. `unknown` is NOT usable (honest: we cannot
// promise it works), which is why such work falls back to the Manual adapter.
export function isUsable(status: CapabilityStatus): boolean {
  return status === "connected" || status === "available";
}
