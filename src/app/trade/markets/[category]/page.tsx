import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { LiveMarketStrip } from "@/components/market/LiveMarketStrip";
import { CATEGORIES, categoryBySlug, instrumentsIn } from "@/lib/markets-catalogue";

export const dynamic = "force-static";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.slug }));
}

export function generateMetadata({ params }: { params: { category: string } }) {
  const category = categoryBySlug(params.category);
  if (!category) return { title: "Markets" };
  return {
    title: `${category.label} markets`,
    description: category.blurb,
  };
}

export default function CategoryPage({ params }: { params: { category: string } }) {
  const category = categoryBySlug(params.category);
  if (!category) notFound();

  const instruments = instrumentsIn(category.id);
  const others = CATEGORIES.filter((item) => item.id !== category.id);

  return (
    <PublicPage active="Trade">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#939699]">
            <Link href="/trade/" className="hover:text-[#131315]">Trade</Link>
            <span aria-hidden>/</span>
            <Link href="/trade/markets/" className="hover:text-[#131315]">Markets</Link>
            <span aria-hidden>/</span>
            <span className="text-[#131315]">{category.label}</span>
          </nav>

          <Kicker>{category.short}</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[48px]">
            {category.label} markets.
          </h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">{category.blurb}</p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-3 text-[14px] font-medium text-white hover:bg-[#b20024]">
              Open account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/login/?redirect=/trading/%3Fdemo%3D1" className="inline-flex items-center gap-2 rounded-[3px] border border-[#c4c8cc] px-5 py-3 text-[14px] font-medium hover:border-[#131315]">
              Try free demo
            </Link>
            <span className="text-[12px] font-semibold text-[#939699]">{instruments.length} {category.unit} priced from the connected provider</span>
          </div>
        </div>
      </section>

      <LiveMarketStrip symbols={instruments.map((instrument) => instrument.symbol)} limit={8} />

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <h2 className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">All {category.label.toLowerCase()} instruments</h2>
            <ul className="mt-4 divide-y divide-[#eef0f1] border-y border-[#eef0f1]">
              {instruments.map((instrument) => (
                <li key={instrument.symbol}>
                  <Link href={`/trade/markets/${category.slug}/${instrument.slug}/`} className="flex items-center justify-between gap-4 py-3.5 transition hover:bg-[#f9f9f9]">
                    <span className="min-w-0">
                      <span className="block text-[14px] font-bold">{instrument.name}</span>
                      <span className="block text-[11.5px] text-[#939699]">{instrument.symbol}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#c4c8cc]" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] leading-5 text-[#939699]">
              Prices come from the market data provider this deployment is connected to. An instrument that the
              provider stops returning is removed from this list rather than shown with a stale quote.
            </p>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[5px] border border-[#eef0f1] bg-[#f9f9f9] p-6">
              <h2 className="text-[15px] font-extrabold">What moves {category.label.toLowerCase()}</h2>
              <p className="mt-2 text-[12.5px] leading-6 text-[#54595e]">{instruments[0]?.driver}</p>
            </div>
            <div className="rounded-[5px] border border-[#eef0f1] p-6">
              <h2 className="text-[15px] font-extrabold">Before you trade</h2>
              <ul className="mt-3 grid gap-2">
                {["Verify your identity to unlock funding", "Practise on the demo tour first", "Check the session hours for each instrument"].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] leading-6 text-[#242528]">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{item}
                  </li>
                ))}
              </ul>
              <Link href="/getting-started/" className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#e4002e]">
                How to open an account <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-[5px] border border-[#eef0f1] p-6">
              <h2 className="text-[15px] font-extrabold">Other markets</h2>
              <ul className="mt-3 grid gap-2">
                {others.map((item) => (
                  <li key={item.id}>
                    <Link href={`/trade/markets/${item.slug}/`} className="flex items-center justify-between text-[12.5px] font-semibold text-[#54595e] hover:text-[#131315]">
                      {item.label}
                      <span className="text-[10px] tabular-nums text-[#939699]">{instrumentsIn(item.id).length}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </PublicPage>
  );
}
