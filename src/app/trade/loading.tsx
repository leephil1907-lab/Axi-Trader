import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro, SkeletonCardGrid, SkeletonTable } from "@/components/Skeletons";

export default function TradeLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <SkeletonCardGrid count={5} columns={4} />
        <SkeletonTable rows={8} />
      </div>
    </PublicPage>
  );
}
