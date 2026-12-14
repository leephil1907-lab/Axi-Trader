import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { ARTICLES_SORTED, ARTICLE_CATEGORIES, articlesByCategory } from "@/lib/articles";

export const metadata = {
  title: "Blog",
  description: "Market mechanics, platform behaviour and risk — written to explain, not to sell.",
};

export const dynamic = "force-static";

const CATEGORY_ACCENT: Record<string, string> = {
  Education: "#e4002e",
  Platform: "#3b5bdb",
  Risk: "#b26a00",
};

export default function BlogPage() {
  const [lead, ...rest] = ARTICLES_SORTED;

  return (
    <PublicPage active="Education">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Blog</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[48px]">
            Insights to sharpen your edge.
          </h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            {ARTICLES_SORTED.length} pieces on how markets work, how this platform behaves, and where the risk actually
            sits. No price predictions and no performance claims.
          </p>

          <nav aria-label="Article categories" className="mt-7 flex flex-wrap gap-2">
            {ARTICLE_CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/blog/?category=${category.toLowerCase()}`}
                className="rounded-[3px] border border-[#c4c8cc] px-3.5 py-2 text-[11px] font-bold text-[#242528] hover:border-[#131315]"
              >
                {category} <span className="text-[#939699]">({articlesByCategory(category).length})</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        {/* Lead article — large, two-column, like the reference's featured card. */}
        <Link
          href={`/blog/${lead.slug}/`}
          className="group grid gap-6 rounded-[5px] border border-[#eef0f1] p-7 transition hover:border-[#131315] lg:grid-cols-[1.3fr_1fr] lg:items-center"
        >
          <div>
            <div className="flex items-center gap-3">
              <span className="rounded-[2px] px-2 py-1 text-[9.5px] font-extrabold uppercase tracking-[.14em] text-white" style={{ backgroundColor: CATEGORY_ACCENT[lead.category] }}>
                {lead.category}
              </span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#939699]">
                <Clock3 className="h-3 w-3" /> {lead.readingMinutes} min read
              </span>
            </div>
            <h2 className="mt-4 text-[28px] font-normal leading-[1.1] tracking-[-.03em] transition group-hover:text-[#e4002e] sm:text-[34px]">
              {lead.title}
            </h2>
            <p className="mt-3 max-w-[620px] text-[13.5px] leading-7 text-[#54595e]">{lead.description}</p>
            <p className="mt-5 flex items-center gap-2 text-[11.5px] font-semibold text-[#939699]">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#f4f5f6] text-[9px] font-extrabold text-[#54595e]">
                {lead.author.slice(0, 1)}
              </span>
              {lead.author} · {new Date(lead.published).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <div className="flex items-center justify-end">
            <span className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-[#131315] px-6 text-[12px] font-extrabold uppercase tracking-[.12em] text-white transition group-hover:bg-[#e4002e]">
              Read article <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>

        {/* Rest — three-up grid with a numbered index, per the reference's 01/02/03 rows. */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((article, index) => (
            <Link
              key={article.slug}
              href={`/blog/${article.slug}/`}
              className="group flex flex-col rounded-[5px] border border-[#eef0f1] p-6 transition hover:border-[#131315]"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold tabular-nums text-[#c4c8cc]">{String(index + 2).padStart(2, "0")}</span>
                <span className="text-[9.5px] font-extrabold uppercase tracking-[.14em]" style={{ color: CATEGORY_ACCENT[article.category] }}>
                  {article.category}
                </span>
              </div>
              <h3 className="mt-3 text-[18px] font-normal leading-[1.2] tracking-[-.02em] transition group-hover:text-[#e4002e]">{article.title}</h3>
              <p className="mt-2 flex-1 text-[12.5px] leading-6 text-[#54595e]">{article.description}</p>
              <p className="mt-4 flex items-center gap-1.5 text-[11px] font-semibold text-[#939699]">
                <Clock3 className="h-3 w-3" /> {article.readingMinutes} min · {article.author}
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[5px] bg-[#f9f9f9] p-7">
          <div>
            <p className="text-[15px] font-bold">Want the structured version?</p>
            <p className="mt-1 text-[12.5px] text-[#54595e]">The education tracks walk through the same material in order, with a quiz at the end.</p>
          </div>
          <Link href="/learn/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-3 text-[13px] font-medium text-white hover:bg-[#b20024]">
            Education tracks <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
