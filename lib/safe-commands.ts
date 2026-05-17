// Server-only command allowlist. The /api/actions/run-safe-command endpoint
// can ONLY run entries from this fixed map — there is no path for the client
// to supply a binary, arguments, or shell string.
//
// Hard rules for every entry here:
//   - read-only: no writes, no installs, no daemon starts, no state changes
//   - run via execFile (no shell) with fixed binary + fixed args
//   - timeout, capped output buffer, scrubbed environment
// Imported only by the run-safe-command route handler (server-only in practice).
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export type SafeCommand = {
  id: string;
  label: string;
  bin: string;
  args: string[];
  description: string;
};

export const SAFE_COMMANDS: Record<string, SafeCommand> = {
  "codex.version": {
    id: "codex.version",
    label: "Codex version",
    bin: "codex",
    args: ["--version"],
    description: "Print the installed Codex CLI version.",
  },
  "ollama.list": {
    id: "ollama.list",
    label: "List Ollama models",
    bin: "ollama",
    args: ["list"],
    description: "List local models installed in Ollama.",
  },
  "ollama.ps": {
    id: "ollama.ps",
    label: "Running models",
    bin: "ollama",
    args: ["ps"],
    description: "Show models currently loaded in memory.",
  },
  "node.version": {
    id: "node.version",
    label: "Node version",
    bin: "node",
    args: ["--version"],
    description: "Print the Node.js runtime version.",
  },
  "git.status": {
    id: "git.status",
    label: "Repo git status",
    bin: "git",
    args: ["status", "--short", "--branch"],
    description: "Show the project's working-tree status (read-only).",
  },
};

export type SafeCommandResult = {
  ok: boolean;
  id: string;
  command?: string;
  stdout?: string;
  stderr?: string;
  error?: string;
};

const cap = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "\n…(truncated)" : s);

/** Run an allowlisted command. Unknown ids are rejected without executing. */
export async function runSafeCommand(id: string): Promise<SafeCommandResult> {
  const cmd = SAFE_COMMANDS[id];
  if (!cmd) {
    return { ok: false, id, error: `'${id}' is not an allowlisted command.` };
  }
  try {
    const { stdout, stderr } = await execFileAsync(cmd.bin, cmd.args, {
      timeout: 5000,
      maxBuffer: 256 * 1024,
      cwd: process.cwd(),
      // scrubbed env — only what a read-only CLI needs to resolve itself
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "",
        NODE_ENV: process.env.NODE_ENV ?? "production",
      } as NodeJS.ProcessEnv,
      windowsHide: true,
    });
    return {
      ok: true,
      id,
      command: `${cmd.bin} ${cmd.args.join(" ")}`,
      stdout: cap(stdout.trim(), 8000),
      stderr: cap(stderr.trim(), 1000),
    };
  } catch (err) {
    const e = err as { shortMessage?: string; message?: string; stdout?: string };
    return {
      ok: false,
      id,
      command: `${cmd.bin} ${cmd.args.join(" ")}`,
      error: cap(e.shortMessage ?? e.message ?? "command failed", 400),
      stdout: e.stdout ? cap(String(e.stdout).trim(), 4000) : undefined,
    };
  }
}
