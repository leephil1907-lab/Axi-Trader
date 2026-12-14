import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro } from "@/components/Skeletons";

export default function PricingLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <div className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8">
        <div className="mt-10 grid gap-4 sm:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-[6px] border border-[var(--axi-border)] bg-white p-6">
              <div className="skeleton-bar h-2.5 w-24" />
              <div className="skeleton-bar mt-6 h-9 w-28" />
              <div className="skeleton-bar mt-3 h-3 w-32" />
              <div className="mt-7 space-y-3">
                {Array.from({ length: 5 }).map((__, j) => (
                  <div key={j} className="skeleton-bar h-3 w-full" />
                ))}
              </div>
              <div className="skeleton-bar mt-7 h-11 w-full" />
            </div>
          ))}
        </div>
      </div>
    </PublicPage>
  );
}
