import { Dashboard } from "@/components/Dashboard";
import { CapabilityRegistryPanel } from "@/components/CapabilityRegistryPanel";

// /system hosts the original AI Command Center dashboard verbatim — the full
// agent grid, local-LLM console, event stream, and workflow panels. The
// capability registry (live availability / version / capabilities) is mounted
// above it so operators see what every agent/tool can do and whether it is
// actually reachable.
export default function SystemPage() {
  return (
    <div className="route-wrap">
      <CapabilityRegistryPanel />
      <Dashboard />
    </div>
  );
}
