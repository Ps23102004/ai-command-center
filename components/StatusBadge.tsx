import { toneForStatus } from "@/lib/types";

// Shared status pill. Any status string maps to one of five color tones.
export function StatusBadge({ status }: { status: string }) {
  const tone = toneForStatus(status);
  return (
    <span className={`badge tone-${tone}`}>
      <span className="badge-dot" aria-hidden />
      {status}
    </span>
  );
}
