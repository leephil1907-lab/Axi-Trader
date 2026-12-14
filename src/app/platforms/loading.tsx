import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro, SkeletonCardGrid } from "@/components/Skeletons";

export default function PlatformsLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <div className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8">
        <SkeletonCardGrid count={3} columns={3} />
      </div>
    </PublicPage>
  );
}
