type Accent = "cyan" | "violet" | "green" | "amber";

// Compact headline metric for the top summary row.
export function MetricTile({
  label,
  value,
  hint,
  accent = "cyan",
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: Accent;
}) {
  return (
    <div className={`metric-tile accent-${accent}`}>
      <div className="metric-label">{label}</div>
      <div className="metric-value mono">{value}</div>
      {hint ? <div className="metric-hint">{hint}</div> : null}
    </div>
  );
}
