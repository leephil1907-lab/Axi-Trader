import { AxiAppShell } from "@/components/AxiAppShell";
import { SkeletonBar, SkeletonTable } from "@/components/Skeletons";

export default function WithdrawLoading() {
  return (
    <AxiAppShell>
      <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
        <SkeletonBar className="h-2.5 w-20" />
        <SkeletonBar className="mt-5 h-9 w-48" />
        <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-[6px] border border-[var(--axi-border)] bg-white p-6" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="mb-5 flex items-center gap-3">
                <div className="skeleton-bar h-7 w-7 rounded-full" />
                <div className="skeleton-bar h-3 w-40" />
              </div>
            ))}
            <SkeletonBar className="h-11 w-full" />
            <SkeletonBar className="mt-4 h-11 w-full" />
          </div>
          <div className="rounded-[6px] border border-[var(--axi-border)] bg-white p-6" aria-hidden="true">
            <SkeletonBar className="h-3 w-28" />
            <SkeletonBar className="mt-5 h-8 w-32" />
            <SkeletonBar className="mt-4 h-3 w-full" />
            <SkeletonBar className="mt-2 h-3 w-3/4" />
          </div>
        </div>
        <SkeletonTable rows={4} />
      </div>
    </AxiAppShell>
  );
}
