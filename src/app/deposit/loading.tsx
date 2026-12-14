import { AxiAppShell } from "@/components/AxiAppShell";
import { SkeletonBar, SkeletonTable } from "@/components/Skeletons";

export default function DepositLoading() {
  return (
    <AxiAppShell>
      <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
        <SkeletonBar className="h-2.5 w-20" />
        <SkeletonBar className="mt-5 h-9 w-56" />
        <SkeletonBar className="mt-4 h-3.5 w-[min(100%,480px)]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-[6px] border border-[var(--axi-border)] bg-white p-5">
              <SkeletonBar className="h-4 w-40" />
              <SkeletonBar className="mt-4 h-3 w-full" />
              <SkeletonBar className="mt-2 h-3 w-4/5" />
              <SkeletonBar className="mt-5 h-11 w-full" />
            </div>
          ))}
        </div>
        <SkeletonTable rows={5} />
      </div>
    </AxiAppShell>
  );
}
