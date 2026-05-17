"use client";

import { useState } from "react";

type Tone = "default" | "primary" | "danger";

// Generic action button. When `confirm` is set it arms a two-step confirm
// gate before firing — used for anything that executes a command.
export function ActionButton({
  label,
  tone = "default",
  confirm = false,
  busy = false,
  onClick,
}: {
  label: string;
  tone?: Tone;
  confirm?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  const [armed, setArmed] = useState(false);

  if (armed) {
    return (
      <span className="action-confirm">
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            setArmed(false);
            onClick();
          }}
        >
          Confirm
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setArmed(false)}
        >
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-${tone}`}
      disabled={busy}
      onClick={() => (confirm ? setArmed(true) : onClick())}
    >
      {busy ? "running…" : label}
    </button>
  );
}
