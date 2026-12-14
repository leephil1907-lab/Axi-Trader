import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock3, ShieldAlert } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { ARTICLES, articleBySlug } from "@/lib/articles";

export const dynamic = "force-static";

export function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }) {
  const article = articleBySlug(params.slug);
  if (!article) return { title: "Article" };
  return { title: article.title, description: article.description };
}

export default function ArticlePage({ params }: { params: { slug: string } }) {
  const article = articleBySlug(params.slug);
  if (!article) notFound();

  const related = (article.related ?? [])
    .map((slug) => articleBySlug(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <PublicPage active="Education">
      <article>
        <header className="border-b border-[#eef0f1] bg-white">
          <div className="mx-auto max-w-[820px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <Link href="/blog/" className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#54595e] hover:text-[#e4002e]">
              <ArrowLeft className="h-3.5 w-3.5" /> All articles
            </Link>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Kicker>{article.category}</Kicker>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#939699]">
                <Clock3 className="h-3 w-3" /> {article.readingMinutes} min read
              </span>
            </div>
            <h1 className="mt-4 text-[32px] font-normal leading-[1.08] tracking-[-.035em] sm:text-[42px]">{article.title}</h1>
            <p className="mt-4 max-w-[700px] text-[15px] leading-7 text-[#54595e]">{article.description}</p>
            <p className="mt-6 flex items-center gap-2 text-[11.5px] font-semibold text-[#939699]">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[#f4f5f6] text-[10px] font-extrabold text-[#54595e]">
                {article.author.slice(0, 1)}
              </span>
              {article.author} · {new Date(article.published).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-[820px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="space-y-9">
            {article.sections.map((section, index) => (
              <section key={index}>
                {section.heading && (
                  <h2 className="text-[21px] font-extrabold tracking-[-.02em]">
                    <span className="mr-2.5 text-[#e4002e] text-[13px] align-middle tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                    {section.heading}
                  </h2>
                )}
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className={`text-[14.5px] leading-[1.85] text-[#393b40] ${section.heading ? "mt-3" : ""}`}>
                    {paragraph}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-4 space-y-2 border-l-2 border-[#eef0f1] pl-5">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="text-[13.5px] leading-7 text-[#54595e]">{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="mt-12 flex gap-3 rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8a6d00]" />
            <p className="text-[12px] leading-6 text-[#7a5a00]">
              This article is general information, not investment advice, and it does not take your circumstances into
              account. Trading leveraged products can lose you more than you deposit.
            </p>
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-[#eef0f1] pt-8 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-3 text-[13.5px] font-medium text-white hover:bg-[#b20024]">
              Open an account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/learn/" className="inline-flex items-center gap-2 text-[13px] font-bold text-[#54595e] hover:text-[#131315]">
              Education tracks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {related.length > 0 && (
            <div className="mt-12">
              <h2 className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">Read next</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {related.map((item) => (
                  <Link key={item.slug} href={`/blog/${item.slug}/`} className="group rounded-[5px] border border-[#eef0f1] p-5 transition hover:border-[#131315]">
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[.14em] text-[#e4002e]">{item.category}</p>
                    <p className="mt-2 text-[14px] font-bold leading-snug transition group-hover:text-[#e4002e]">{item.title}</p>
                    <p className="mt-1.5 text-[11.5px] text-[#939699]">{item.readingMinutes} min read</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>
    </PublicPage>
  );
}
