// QA for Execution Layer Phase 1 — exercises the real orchestration layer over
// HTTP (no mocks): capability registry honesty, the queue→execution lifecycle,
// the guarded state machine (illegal transitions rejected), forbidden-key
// safety, and the real SSE lifecycle event stream. Plus a source grep proving
// lib/execution never touches a process API.
import { readFileSync, readdirSync } from "fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3007";
const fails = [];
const oks = [];
const ok = (m) => oks.push(m);
const bad = (m) => fails.push(m);
const j = async (res) => ({ status: res.status, body: await res.json().catch(() => null) });

// ---- 1. Capability registry is honest -------------------------------------
const LEVELS = ["connected", "available", "unavailable", "unknown", "not-configured"];
{
  const { status, body } = await j(await fetch(`${BASE}/api/registry`, { cache: "no-store" }));
  if (status !== 200 || !Array.isArray(body?.providers)) bad("registry: not 200 / no providers");
  else {
    const providers = body.providers;
    const allHonest = providers.every((p) => LEVELS.includes(p.status) && Array.isArray(p.capabilities) && p.lastCheckedAt);
    allHonest ? ok(`registry: ${providers.length} providers, all status levels honest`) : bad("registry: a provider has an invalid status/shape");
    const manual = providers.find((p) => p.id === "manual");
    manual?.status === "connected" ? ok("registry: manual = connected") : bad("registry: manual should be connected");
    const codex = providers.find((p) => p.id === "codex");
    codex && LEVELS.includes(codex.status) ? ok(`registry: codex = ${codex.status}${codex.version ? ` v${codex.version}` : ""} [${codex.capabilities.join(", ")}]`) : bad("registry: codex missing");
    const gn = providers.find((p) => p.id === "gitnexus");
    gn ? ok(`registry: gitnexus = ${gn.status} [${gn.capabilities.join(", ")}]`) : bad("registry: gitnexus missing");
  }
}

// ---- 2. Lifecycle: stage → approve → start → complete ----------------------
// child "manual" derives to the Manual adapter (always connected) so the flow
// is deterministic regardless of whether Ollama/Codex are connected.
const title = "QA — execution lifecycle smoke";
let stagedId = null;
let execId = null;
{
  const { body } = await j(await fetch(`${BASE}/api/queue`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verb: "coder.manual.review", title }),
  }));
  stagedId = body?.item?.id ?? null;
  stagedId ? ok(`staged: ${stagedId}`) : bad("stage failed");
}
if (stagedId) {
  const { body } = await j(await fetch(`${BASE}/api/queue`, {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: stagedId, status: "approved" }),
  }));
  execId = body?.execution?.id ?? null;
  if (execId && body.execution.status === "queued") ok(`approve → execution ${execId} (queued, agent=${body.execution.agent})`);
  else bad("approve did not create a queued execution");
  // ownership graph present?
  const own = body?.execution?.ownership;
  own && own.createdBy && own.assignedTo && own.currentOwner ? ok(`ownership: created=${own.createdBy} reviewed=${own.reviewedBy} assigned=${own.assignedTo} owner=${own.currentOwner}`) : bad("ownership graph missing");
}
if (execId) {
  let r = await j(await fetch(`${BASE}/api/executions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: execId, action: "start" }) }));
  r.body?.execution?.status === "running" ? ok("start → running") : bad(`start failed: ${r.body?.error ?? r.status}`);

  // illegal: start again while running
  r = await j(await fetch(`${BASE}/api/executions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: execId, action: "start" }) }));
  r.status === 400 ? ok(`illegal transition rejected: ${r.body?.error}`) : bad("illegal running→running was NOT rejected");

  // forbidden-key safety on a transition
  r = await j(await fetch(`${BASE}/api/executions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: execId, action: "complete", command: "rm -rf /" }) }));
  r.status === 400 && /forbidden/i.test(r.body?.error ?? "") ? ok(`forbidden key rejected: ${r.body?.error}`) : bad("forbidden key on transition was NOT rejected");

  // complete for real
  r = await j(await fetch(`${BASE}/api/executions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: execId, action: "complete", logs: [{ level: "ok", text: "verified by QA" }] }) }));
  r.body?.execution?.status === "completed" ? ok(`complete → completed (owner now ${r.body.execution.ownership.currentOwner})`) : bad("complete failed");

  // illegal: start a completed (terminal) execution
  r = await j(await fetch(`${BASE}/api/executions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: execId, action: "start" }) }));
  r.status === 400 ? ok(`terminal transition rejected: ${r.body?.error}`) : bad("start on completed was NOT rejected");
}

// ---- 3. Approval gate is mandatory: cannot execute an unapproved item -------
{
  const { body } = await j(await fetch(`${BASE}/api/queue`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verb: "coder.manual.review", title: "QA — never approved" }),
  }));
  const unapprovedId = body?.item?.id;
  const r = await j(await fetch(`${BASE}/api/executions`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stagedId: unapprovedId }),
  }));
  r.status === 400 && /approved/i.test(r.body?.error ?? "") ? ok("approval gate: unapproved item refused execution") : bad("approval gate: unapproved item was NOT refused");
}

// ---- 4. Real lifecycle events arrive on the SSE stream ---------------------
{
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2500);
  const seen = new Set();
  try {
    const res = await fetch(`${BASE}/api/events`, { signal: ctrl.signal, headers: { Accept: "text/event-stream" } });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const blocks = buf.split("\n\n");
      buf = blocks.pop() ?? "";
      for (const b of blocks) {
        const ev = /event: (\w+)/.exec(b)?.[1];
        const data = /data: (.*)/.exec(b)?.[1];
        if (ev === "task" && data) {
          try { seen.add(JSON.parse(data).type); } catch {}
        }
      }
    }
  } catch { /* aborted by timeout — expected */ } finally { clearTimeout(t); }
  const need = ["task.created", "task.approved", "task.started", "task.completed"];
  const got = need.filter((n) => seen.has(n));
  got.length >= 3 ? ok(`SSE lifecycle events replayed: ${[...seen].join(", ")}`) : bad(`SSE: expected lifecycle events, saw ${[...seen].join(", ") || "none"}`);
}

// ---- 5. Architecture: lib/execution never touches a process API ------------
{
  // Match ACTUAL usage, not mentions: scan source with comments stripped so a
  // module documenting "never use child_process" is not flagged for saying so.
  const BANNED = /child_process|execFile|\bexec\s*\(|\bspawn\s*\(|\bnew Function|\beval\s*\(/;
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const dir = "lib/execution";
  let dirty = [];
  const walk = (d) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = `${d}/${f.name}`;
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith(".ts")) {
        if (BANNED.test(stripComments(readFileSync(p, "utf8")))) dirty.push(p);
      }
    }
  };
  walk(dir);
  dirty.length === 0 ? ok("safety: no process/shell APIs anywhere in lib/execution") : bad(`safety: process API found in ${dirty.join(", ")}`);
}

// ---- report ----------------------------------------------------------------
console.log("\n--- Execution Layer QA ---");
for (const m of oks) console.log("  ✓ " + m);
for (const m of fails) console.log("  ✗ " + m);
console.log(`\n${oks.length} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
