/**
 * Route-transition skeletons.
 *
 * These are deliberately shaped like the real layouts they stand in for: same
 * outer padding, same column counts, same heading metrics. A skeleton that does
 * not match its page is worse than none — the content visibly jumps when it
 * arrives. Keep each block in sync with the page it serves.
 *
 * Everything is `aria-hidden` and marked `role="presentation"`; screen readers
 * get the page the moment it renders rather than a wall of empty boxes. The
 * shimmer is a CSS gradient sweep rather than a per-element animation so a page
 * with 40 placeholders still costs one composited layer.
 */

type Block = { className?: string };

const BAR = "skeleton-bar";

export function SkeletonBar({ className = "" }: Block) {
  return <div className={`${BAR} ${className}`} aria-hidden="true" />;
}

export function SkeletonCircle({ className = "h-10 w-10" }: Block) {
  return <div className={`skeleton-bar rounded-full ${className}`} aria-hidden="true" />;
}

/** Page chrome stand-in: eyebrow, two-line headline, supporting copy. */
export function SkeletonPageIntro() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-12 sm:px-8 sm:pt-16" aria-hidden="true">
      <SkeletonBar className="h-2.5 w-24" />
      <SkeletonBar className="mt-6 h-11 w-[min(100%,620px)] sm:h-14" />
      <SkeletonBar className="mt-3 h-11 w-[min(70%,430px)] sm:h-14" />
      <SkeletonBar className="mt-7 h-3.5 w-[min(100%,520px)]" />
      <SkeletonBar className="mt-2.5 h-3.5 w-[min(80%,390px)]" />
    </div>
  );
}

/** The homepage hero: 01–05 carousel frame with caption block at the left. */
export function SkeletonHero() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 pt-6 sm:px-8" aria-hidden="true">
      <div className="relative overflow-hidden rounded-[6px] bg-[#131315]">
        <div className="skeleton-block relative aspect-[16/9] w-full sm:aspect-[21/9]" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
          <SkeletonBar className="h-2 w-28 bg-white/25" />
          <SkeletonBar className="mt-5 h-8 w-[min(100%,440px)] bg-white/25 sm:h-12" />
          <SkeletonBar className="mt-3 h-8 w-[min(70%,320px)] bg-white/25 sm:h-12" />
          <div className="mt-6 flex gap-3">
            <SkeletonBar className="h-11 w-36 bg-white/25" />
            <SkeletonBar className="h-11 w-32 bg-white/25" />
          </div>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <SkeletonBar key={i} className="h-1 w-10" />
        ))}
      </div>
    </section>
  );
}

/** A row of three or four bordered cards, as used by products, features, tools. */
export function SkeletonCardGrid({ count = 4, columns = 4 }: { count?: number; columns?: number }) {
  const grid = columns === 3 ? "sm:grid-cols-3" : columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4";
  return (
    <div className={`mt-10 grid gap-4 ${grid}`} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-[6px] border border-[var(--axi-border)] bg-white p-5">
          <SkeletonCircle className="h-9 w-9 rounded-[6px]" />
          <SkeletonBar className="mt-5 h-4 w-3/4" />
          <SkeletonBar className="mt-3 h-3 w-full" />
          <SkeletonBar className="mt-2 h-3 w-5/6" />
        </div>
      ))}
    </div>
  );
}

/** Table shell for the market list and position views. */
export function SkeletonTable({ rows = 8 }: { rows?: number }) {
  return (
    <div className="mt-8 overflow-hidden rounded-[6px] border border-[var(--axi-border)]" aria-hidden="true">
      <div className="flex items-center gap-4 border-b border-[var(--axi-border)] bg-[#f9f9f9] px-4 py-3">
        <SkeletonBar className="h-2.5 w-24" />
        <SkeletonBar className="ml-auto h-2.5 w-16" />
        <SkeletonBar className="h-2.5 w-16" />
        <SkeletonBar className="h-2.5 w-16" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-[#eef0f2] px-4 py-4 last:border-0">
          <SkeletonCircle className="h-7 w-7" />
          <SkeletonBar className="h-3 w-32" />
          <SkeletonBar className="ml-auto h-3 w-16" />
          <SkeletonBar className="h-3 w-16" />
          <SkeletonBar className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Signed-in area shell: page title plus a stack of panels. */
export function SkeletonDashboard() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8" aria-hidden="true">
      <SkeletonBar className="h-2.5 w-20" />
      <SkeletonBar className="mt-5 h-9 w-64" />
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-[6px] border border-[var(--axi-border)] bg-white p-5">
            <SkeletonBar className="h-2.5 w-20" />
            <SkeletonBar className="mt-4 h-8 w-32" />
            <SkeletonBar className="mt-3 h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-[6px] border border-[var(--axi-border)] bg-white p-5">
        <SkeletonBar className="h-3 w-40" />
        <SkeletonBar className="mt-5 h-2.5 w-full" />
        <SkeletonBar className="mt-3 h-2.5 w-11/12" />
        <SkeletonBar className="mt-3 h-2.5 w-4/5" />
      </div>
    </div>
  );
}

/** Long-form article: heading, meta line, then paragraphs of uneven length. */
export function SkeletonArticle() {
  const widths = ["w-full", "w-11/12", "w-full", "w-3/4", "w-full", "w-5/6", "w-2/3"];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-12 sm:px-8" aria-hidden="true">
      <SkeletonBar className="h-2.5 w-24" />
      <SkeletonBar className="mt-6 h-10 w-full" />
      <SkeletonBar className="mt-3 h-10 w-2/3" />
      <div className="mt-7 flex items-center gap-3">
        <SkeletonCircle className="h-9 w-9" />
        <SkeletonBar className="h-3 w-32" />
      </div>
      <SkeletonBar className="mt-9 h-3 w-full" />
      <div className="mt-8 space-y-3">
        {widths.map((w, i) => (
          <SkeletonBar key={i} className={`h-3 ${w}`} />
        ))}
      </div>
      <div className="mt-10 space-y-3">
        {widths.slice(0, 5).map((w, i) => (
          <SkeletonBar key={i} className={`h-3 ${w}`} />
        ))}
      </div>
    </div>
  );
}

/** Two-column marketing page: prose at the left, sticky card at the right. */
export function SkeletonTwoColumn() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8" aria-hidden="true">
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <SkeletonBar className="h-2.5 w-24" />
          <SkeletonBar className="mt-6 h-10 w-full" />
          <SkeletonBar className="mt-3 h-10 w-3/4" />
          <div className="mt-8 space-y-3">
            {["w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-2/3"].map((w, i) => (
              <SkeletonBar key={i} className={`h-3 ${w}`} />
            ))}
          </div>
        </div>
        <div className="rounded-[6px] border border-[var(--axi-border)] bg-white p-6">
          <SkeletonBar className="h-4 w-32" />
          <SkeletonBar className="mt-5 h-11 w-full" />
          <SkeletonBar className="mt-3 h-11 w-full" />
          <SkeletonBar className="mt-5 h-11 w-full" />
          <SkeletonBar className="mt-5 h-3 w-3/4" />
        </div>
      </div>
    </div>
  );
}
