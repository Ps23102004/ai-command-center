import type { Source } from "@/lib/types";

// Tags a value as probed-live vs mock so the dashboard never overclaims.
export function SourceBadge({ source }: { source: Source }) {
  return (
    <span className={`src-badge src-${source}`} title={`Data source: ${source}`}>
      {source === "live" ? "LIVE" : "MOCK"}
    </span>
  );
}
