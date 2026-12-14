import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro, SkeletonTable } from "@/components/Skeletons";

export default function MarketsLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8 pb-16">
        <div className="mt-8 flex gap-2" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-bar h-8 w-24 rounded-full" />
          ))}
        </div>
        <SkeletonTable rows={10} />
      </div>
    </PublicPage>
  );
}
