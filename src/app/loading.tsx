import { PublicPage } from "@/components/SiteChrome";
import { SkeletonHero, SkeletonCardGrid, SkeletonTable } from "@/components/Skeletons";

/**
 * Homepage fallback. Mirrors the real order — hero carousel, marquee, then the
 * card rails — so the first paint is already the right shape and nothing below
 * shifts when the content streams in.
 */
export default function HomeLoading() {
  return (
    <PublicPage>
      <SkeletonHero />
      <div className="mx-auto mt-4 max-w-[1240px] px-5 sm:px-8" aria-hidden="true">
        <div className="skeleton-bar h-9 w-full rounded-[3px]" />
      </div>
      <div className="mx-auto max-w-[1240px] px-5 pt-14 sm:px-8">
        <SkeletonCardGrid count={4} columns={4} />
      </div>
      <div className="mx-auto max-w-[1240px] px-5 pt-14 sm:px-8">
        <SkeletonTable rows={5} />
      </div>
    </PublicPage>
  );
}
