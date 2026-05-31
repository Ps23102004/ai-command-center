import { Cockpit } from "@/components/Cockpit";

// `/` is the KRONOS Neural Cockpit. All data is fetched client-side by
// <Cockpit> with loading states, so first paint is never blocked on a probe.
// The original dashboard now lives at /system.
export default function Page() {
  return <Cockpit />;
}
