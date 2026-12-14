import { PublicPage } from "@/components/SiteChrome";
import { SkeletonPageIntro, SkeletonTwoColumn } from "@/components/Skeletons";

export default function AboutLoading() {
  return (
    <PublicPage>
      <SkeletonPageIntro />
      <SkeletonTwoColumn />
    </PublicPage>
  );
}
