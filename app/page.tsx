import { Dashboard } from "@/components/Dashboard";

// Thin server shell. All data is fetched client-side by <Dashboard> with
// loading states, so first paint is never blocked on a live probe.
export default function Page() {
  return <Dashboard />;
}
