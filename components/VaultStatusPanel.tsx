import type { VaultStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { relativeTime } from "@/lib/formatters";

// Obsidian vault / memory-index mock panel.
export function VaultStatusPanel({ vault }: { vault: VaultStatus }) {
  const stats: Array<{ value: string; caption: string }> = [
    { value: vault.notesCount.toLocaleString(), caption: "Notes" },
    { value: vault.embeddingsCount.toLocaleString(), caption: "Embeddings" },
    { value: `${vault.indexedFolders.length}`, caption: "Indexed folders" },
    { value: relativeTime(vault.lastSync), caption: "Last sync" },
  ];
  return (
    <section className="card panel">
      <div className="panel-head">
        <h2 className="panel-title">Obsidian Vault</h2>
        <StatusBadge status={vault.graphStatus} />
      </div>
      <div className="vault-grid">
        {stats.map((s) => (
          <div className="vault-stat" key={s.caption}>
            <span className="vault-num mono">{s.value}</span>
            <span className="vault-cap dim">{s.caption}</span>
          </div>
        ))}
      </div>
      <div className="vault-folders">
        <span className="vault-cap dim">Indexed folders</span>
        <ul className="chip-list">
          {vault.indexedFolders.map((folder) => (
            <li key={folder} className="chip mono">
              {folder}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
