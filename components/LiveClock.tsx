"use client";

import { useEffect, useState } from "react";

// The one client component: a ticking local clock so the header feels live.
// Renders a placeholder until mounted to avoid an SSR/client hydration mismatch.
export function LiveClock() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const tick = () =>
      setTime(new Date().toLocaleTimeString([], { hour12: false }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <span className="mono clock">{time ?? "--:--:--"}</span>;
}
