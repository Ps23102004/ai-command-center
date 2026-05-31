"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ObsidianInfo } from "@/lib/types";
import { relativeTime } from "@/lib/formatters";

// /memory — the Obsidian vault (PulseOS long-term memory). Live: note count +
// recent notes from the bounded filesystem scan. Honest not-found state.
export default function MemoryPage() {
  const [info, setInfo] = useState<ObsidianInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/obsidian").then((r) => r.json()).then(setInfo).finally(() => setLoading(false));
  }, []);

  const openVault = () => window.open("obsidian://open?vault=Obsidian-Vault", "_blank", "noopener,noreferrer");

  return (
    <div className="route-wrap">
      <div className="page-head">
        <h2>Memory</h2>
        <p>The Obsidian vault is the PulseOS hippocampus — decisions, ADRs, and learned fixes. Scanned live (symlink-safe, bounded).</p>
        <div className="node-links">
          <Link href="/#memory" className="btn btn-ghost btn-sm">← Memory node</Link>
          <Link href="/agents#obsidian" className="btn btn-ghost btn-sm">← Obsidian agent</Link>
        </div>
      </div>

      <section className="card panel" aria-label="Vault status">
        <div className="panel-head">
          <span className="panel-title">Obsidian Vault</span>
          <span className="panel-meta">
            <span className={`src-badge ${info?.exists ? "src-live" : "src-mock"}`}>{info?.exists ? "LIVE" : "NOT FOUND"}</span>
            {info?.exists ? `${info.noteCount} notes` : ""}
          </span>
        </div>

        {loading ? (
          <div className="skeleton" style={{ height: 100 }} aria-hidden />
        ) : !info?.exists ? (
          <p className="empty-note">
            Vault not found at <code>{info?.vaultPath}</code>. Set <code>OBSIDIAN_VAULT_PATH</code> or create the vault, then reload.
          </p>
        ) : (
          <>
            <dl className="kv-grid">
              <div className="kv-wide"><dt>Vault path</dt><dd className="breakable mono">{info.vaultPath}</dd></div>
              <div><dt>Notes scanned</dt><dd>{info.noteCount}</dd></div>
              <div><dt>Checked</dt><dd>{relativeTime(info.checkedAt)}</dd></div>
            </dl>
            <button type="button" className="btn btn-sm" onClick={openVault} style={{ alignSelf: "flex-start" }}>Open vault in Obsidian</button>
          </>
        )}
      </section>

      {info?.exists && info.recentNotes.length > 0 && (
        <section className="card panel" aria-label="Recent notes">
          <div className="panel-head"><span className="panel-title">Recent notes</span></div>
          <ul className="cmd-list">
            {info.recentNotes.map((n) => (
              <li key={n.rel} className="cmd-row">
                <span className="cmd-info">
                  <span className="cmd-label">{n.name}</span>
                  <span className="cmd-code mono">{n.rel}</span>
                </span>
                <span className="dim mono" style={{ fontSize: 11 }}>{relativeTime(n.modified)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
