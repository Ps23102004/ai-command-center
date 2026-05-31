import { Dashboard } from "@/components/Dashboard";

// /system hosts the original AI Command Center dashboard verbatim — the full
// agent grid, local-LLM console, event stream, and workflow panels. It is
// preserved here (moved off root) so the live backend wiring keeps working
// exactly as before while `/` becomes the new KRONOS cockpit.
export default function SystemPage() {
  return <Dashboard />;
}
