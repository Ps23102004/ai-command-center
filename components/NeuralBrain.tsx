"use client";

import { LOBES, type Lobe } from "@/lib/lobes";

// The cockpit centerpiece: a magenta PulseOS core with 7 lobes orbiting on a
// ring, joined by animated "tentacle" links. Pure SVG + CSS (no deps). Lobes
// are real buttons (keyboard + pointer); clicking one opens the inspector.
//
// Truthfulness: a lobe only "breathes" (is-live) when its backing probe is
// actually up. Simulated lobes are dimmed and badged SIM — never shown active.

const CX = 300;
const CY = 300;
const RING = 212; // orbit radius
const CORE_R = 46;
const LOBE_R = 40;

export type BrainProps = {
  /** lobe.id -> whether its backing probe is currently live */
  liveness: Record<string, boolean>;
  /** installed Ollama model names, for binding child models */
  installedModels: string[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

function lobePos(index: number, total: number) {
  // start at the top (-90°) and go clockwise
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  return { x: CX + RING * Math.cos(angle), y: CY + RING * Math.sin(angle) };
}

function realityBadge(lobe: Lobe, live: boolean) {
  if (lobe.reality === "gate") return { txt: "GATE", color: "var(--lobe-gate)" };
  if (lobe.reality === "simulated") return { txt: "SIM", color: "var(--amber)" };
  return live
    ? { txt: "LIVE", color: "var(--green)" }
    : { txt: "IDLE", color: "var(--idle)" };
}

export function NeuralBrain({
  liveness,
  installedModels,
  selectedId,
  onSelect,
}: BrainProps) {
  return (
    <div className="card brain-card">
      <svg className="brain-svg" viewBox="0 0 600 600" role="group" aria-label="PulseOS neural cockpit">
        {/* tentacle links core -> lobe */}
        {LOBES.map((lobe, i) => {
          const p = lobePos(i, LOBES.length);
          const live = !!liveness[lobe.id] && lobe.reality === "real";
          return (
            <path
              key={`t-${lobe.id}`}
              className={`brain-tentacle${live ? "" : " is-dim"}`}
              style={{ stroke: `var(${lobe.token})` }}
              d={`M ${CX} ${CY} Q ${(CX + p.x) / 2 + 18} ${(CY + p.y) / 2 - 18} ${p.x} ${p.y}`}
            />
          );
        })}

        {/* orbit ring */}
        <circle cx={CX} cy={CY} r={RING} fill="none" stroke="var(--border)" strokeDasharray="2 7" opacity={0.5} />

        {/* core */}
        <circle className="brain-core-halo" cx={CX} cy={CY} r={64} fill="var(--magenta)" opacity={0.2} />
        <circle className="brain-core" cx={CX} cy={CY} r={CORE_R} fill="url(#coreGrad)" stroke="var(--magenta)" strokeWidth={2} />
        <text x={CX} y={CY - 4} textAnchor="middle" className="lobe-label" style={{ fontSize: 13 }}>PulseOS</text>
        <text x={CX} y={CY + 11} textAnchor="middle" className="lobe-region">core</text>
        <defs>
          <radialGradient id="coreGrad" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#ff7ab5" />
            <stop offset="100%" stopColor="#9a1450" />
          </radialGradient>
        </defs>

        {/* lobes */}
        {LOBES.map((lobe, i) => {
          const p = lobePos(i, LOBES.length);
          const live = !!liveness[lobe.id] && lobe.reality === "real";
          const badge = realityBadge(lobe, !!liveness[lobe.id]);
          const selected = selectedId === lobe.id;
          const cls = [
            "brain-lobe",
            live ? "is-live" : "",
            lobe.reality === "simulated" ? "is-sim" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <g
              key={lobe.id}
              className={cls}
              role="button"
              tabIndex={0}
              aria-label={`${lobe.name} lobe — ${lobe.region} — ${badge.txt}`}
              aria-pressed={selected}
              onClick={() => onSelect(lobe.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(lobe.id);
                }
              }}
              style={{ color: `var(${lobe.token})` }}
            >
              <circle
                className="lobe-disc"
                cx={p.x}
                cy={p.y}
                r={LOBE_R}
                fill="var(--surface-3)"
                stroke={`var(${lobe.token})`}
                strokeWidth={selected ? 3.5 : 2}
              />
              <text x={p.x} y={p.y - 4} textAnchor="middle" className="lobe-label">{lobe.name}</text>
              <text x={p.x} y={p.y + 9} textAnchor="middle" className="lobe-region">{lobe.region}</text>
              <text x={p.x} y={p.y + 22} textAnchor="middle" className="lobe-badge-txt" style={{ fill: badge.color }}>
                {badge.txt}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="brain-legend">
        <span><i style={{ background: "var(--green)" }} />LIVE — probe up</span>
        <span><i style={{ background: "var(--amber)" }} />SIM — built, dormant</span>
        <span><i style={{ background: "var(--lobe-gate)" }} />GATE — human checkpoint</span>
        <span className="dim mono">{installedModels.length} local models detected</span>
      </div>
    </div>
  );
}
