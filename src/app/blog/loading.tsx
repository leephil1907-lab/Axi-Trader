import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro, SkeletonCardGrid } from "@/components/Skeletons";

export default function BlogLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <div className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8">
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i}>
              <div className="skeleton-bar aspect-[16/10] w-full rounded-[6px]" />
              <div className="skeleton-bar mt-4 h-2.5 w-20" />
              <div className="skeleton-bar mt-3 h-4 w-full" />
              <div className="skeleton-bar mt-2 h-4 w-3/4" />
            </div>
          ))}
        </div>
      </div>
    </PublicPage>
  );
}
