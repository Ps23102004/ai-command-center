// Live/offline indicator for the SSE connection.
export function ConnectionDot({ connected }: { connected: boolean }) {
  return (
    <span className={`conn ${connected ? "conn-on" : "conn-off"}`}>
      <span className="conn-dot" aria-hidden />
      {connected ? "live" : "offline"}
    </span>
  );
}
