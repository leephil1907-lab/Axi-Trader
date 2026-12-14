import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { LiveMarketStrip } from "@/components/market/LiveMarketStrip";
import { CATEGORIES, INSTRUMENT_INFO, instrumentsIn } from "@/lib/markets-catalogue";
import AssetIcon from "@/components/AssetIcon";

export const metadata = {
  title: "Markets",
  description: "Every instrument this deployment prices, grouped by asset class, with the live quote strip.",
};

export default function MarketsIndexPage() {
  const total = INSTRUMENT_INFO.length;

  return (
    <PublicPage active="Trade">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
          <Kicker>Markets</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[48px]">
            Every market we price.
          </h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            {total} instruments across {CATEGORIES.length} asset classes. Each one has its own page with the live
            quote, the session hours and what actually moves it. Nothing is listed here that the provider does not quote.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-3 text-[14px] font-medium text-white hover:bg-[#b20024]">
              Open account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/markets/" className="inline-flex items-center gap-2 rounded-[3px] border border-[#c4c8cc] px-5 py-3 text-[14px] font-medium hover:border-[#131315]">
              Use the market screener
            </Link>
          </div>
        </div>
      </section>

      <LiveMarketStrip limit={8} />

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          {CATEGORIES.map((category) => {
            const instruments = instrumentsIn(category.id);
            return (
              <article key={category.id} className="rounded-[5px] border border-[#eef0f1] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{category.short}</p>
                    <h2 className="mt-2 text-[22px] font-normal tracking-[-.02em]">{category.label}</h2>
                  </div>
                  <Link href={`/trade/markets/${category.slug}/`} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-bold text-[#e4002e]">
                    {instruments.length} {category.unit} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <p className="mt-3 text-[12.5px] leading-6 text-[#54595e]">{category.blurb}</p>
                <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5">
                  {instruments.slice(0, 6).map((instrument) => (
                    <li key={instrument.symbol}>
                      <Link href={`/trade/markets/${category.slug}/${instrument.slug}/`} className="flex items-center gap-2 py-0.5 text-[12px] font-semibold text-[#393b40] hover:text-[#e4002e]">
                        <AssetIcon symbol={instrument.symbol} size={14} />
                        <span className="truncate">{instrument.symbol}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {instruments.length > 6 && (
                  <Link href={`/trade/markets/${category.slug}/`} className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#54595e] hover:text-[#131315]">
                    All {instruments.length} <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </PublicPage>
  );
}
