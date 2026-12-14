import { AxiAppShell } from "@/components/AxiAppShell";
import { SkeletonDashboard } from "@/components/Skeletons";

export default function DashboardLoading() {
  return (
    <AxiAppShell>
      <SkeletonDashboard />
    </AxiAppShell>
  );
}
