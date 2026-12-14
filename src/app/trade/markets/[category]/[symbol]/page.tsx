import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock3, LineChart, ShieldCheck } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { InstrumentQuotePanel } from "@/components/market/InstrumentQuotePanel";
import AssetIcon from "@/components/AssetIcon";
import {
  CATEGORIES, INSTRUMENT_INFO, categoryBySlug, instrumentBySlug, instrumentsIn,
} from "@/lib/markets-catalogue";
import { marketStatus, scheduleFor } from "@/lib/market-sessions";

export const dynamic = "force-static";

export function generateStaticParams() {
  return CATEGORIES.flatMap((category) =>
    instrumentsIn(category.id).map((instrument) => ({ category: category.slug, symbol: instrument.slug })),
  );
}

export function generateMetadata({ params }: { params: { category: string; symbol: string } }) {
  const found = instrumentBySlug(params.category, params.symbol);
  if (!found) return { title: "Market" };
  return {
    title: `${found.instrument.name} (${found.instrument.symbol})`,
    description: `Trade ${found.instrument.name} as a CFD. ${found.instrument.driver}`,
  };
}

export default function InstrumentPage({ params }: { params: { category: string; symbol: string } }) {
  const found = instrumentBySlug(params.category, params.symbol);
  if (!found) notFound();
  const { instrument, category } = found;

  const siblings = instrumentsIn(category.id).filter((item) => item.symbol !== instrument.symbol);
  const status = marketStatus(instrument.symbol);
  const schedule = scheduleFor(instrument.symbol);
  // The full provider name for the subtitle; the catalogue name is the market name.
  const providerName = INSTRUMENT_INFO.find((item) => item.symbol === instrument.symbol)?.name;

  return (
    <PublicPage active="Trade">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#939699]">
            <Link href="/trade/" className="hover:text-[#131315]">Trade</Link>
            <span aria-hidden>/</span>
            <Link href="/trade/markets/" className="hover:text-[#131315]">Markets</Link>
            <span aria-hidden>/</span>
            <Link href={`/trade/markets/${category.slug}/`} className="hover:text-[#131315]">{category.label}</Link>
            <span aria-hidden>/</span>
            <span className="text-[#131315]">{instrument.name}</span>
          </nav>

          <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-start gap-4">
              <AssetIcon symbol={instrument.symbol} size={48} />
              <div>
                <Kicker>{category.short}</Kicker>
                <h1 className="mt-2 text-[32px] font-normal leading-[1.05] tracking-[-.035em] sm:text-[42px]">{instrument.name}</h1>
                <p className="mt-1 font-mono text-[13px] font-bold text-[#54595e]">{instrument.symbol} · {providerName}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider ${status.open ? "bg-[#eef7f0] text-[#0f7a44]" : "bg-[#f4f5f6] text-[#54595e]"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${status.open ? "bg-[#0f9d58]" : "bg-[#939699]"}`} />
                {status.open ? "Market open" : "Market closed"}
              </span>
              <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#b20024]">
                Trade this market <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-[1.55fr_1fr]">
          <div className="space-y-8">
            <InstrumentQuotePanel symbol={instrument.symbol} name={instrument.name} />

            <div>
              <h2 className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">What moves this market</h2>
              <p className="mt-3 max-w-[700px] text-[13.5px] leading-7 text-[#54595e]">{instrument.driver}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[5px] border border-[#eef0f1] p-5">
                <Clock3 className="h-4 w-4 text-[#e4002e]" />
                <p className="mt-3 text-[13.5px] font-bold">Session hours</p>
                <p className="mt-1.5 text-[12px] leading-6 text-[#54595e]">
                  {status.reason || "Trading around the clock."} {status.opensAt ? `Reopens ${new Date(status.opensAt).toUTCString()}.` : ""}
                </p>
                <p className="mt-2 text-[11px] text-[#939699]">
                  {schedule.label} · {schedule.timezone.replace(/_/g, " ")}
                </p>
              </div>
              <div className="rounded-[5px] border border-[#eef0f1] p-5">
                <ShieldCheck className="h-4 w-4 text-[#e4002e]" />
                <p className="mt-3 text-[13.5px] font-bold">Verification first</p>
                <p className="mt-1.5 text-[12px] leading-6 text-[#54595e]">
                  Deposits and withdrawals unlock only once identity verification is approved. You can open the
                  platform and use the demo tour before that.
                </p>
              </div>
            </div>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[5px] border border-[#eef0f1] bg-[#090a0d] p-6 text-white">
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-white/40">Trading this market</p>
              <ol className="mt-4 space-y-4">
                {[
                  { step: "01", title: "Open an account", body: "Four steps, around five minutes: country, details, second factor, profile." },
                  { step: "02", title: "Verify identity", body: "Scan an ID and a proof of address, or defer it and finish from the portal." },
                  { step: "03", title: "Fund and trade", body: "Choose a funding method, then trade from the web workspace or a terminal." },
                ].map((item) => (
                  <li key={item.step} className="flex gap-3">
                    <span className="text-[11px] font-extrabold text-[#f5c842]">{item.step}</span>
                    <span>
                      <span className="block text-[12.5px] font-bold">{item.title}</span>
                      <span className="mt-0.5 block text-[11.5px] leading-5 text-white/55">{item.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <Link href="/register/" className="mt-5 flex h-11 items-center justify-center rounded-[3px] bg-[#e4002e] text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#b20024]">
                Open account
              </Link>
            </div>

            <div className="rounded-[5px] border border-[#eef0f1] p-6">
              <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">
                <LineChart className="h-3.5 w-3.5" /> Others in {category.label.toLowerCase()}
              </p>
              <ul className="mt-3 divide-y divide-[#eef0f1]">
                {siblings.slice(0, 8).map((item) => (
                  <li key={item.symbol}>
                    <Link href={`/trade/markets/${category.slug}/${item.slug}/`} className="flex items-center justify-between gap-3 py-2.5 hover:text-[#e4002e]">
                      <span className="text-[12.5px] font-semibold">{item.name}</span>
                      <span className="font-mono text-[10.5px] text-[#939699]">{item.symbol}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <p className="mt-10 max-w-[900px] text-[11px] leading-5 text-[#939699]">
          This page describes a single instrument. Prices shown above come from the same provider the order ticket
          reads; when that provider is unreachable the panel says so and no order can be sent. CFDs are leveraged
          products and you can lose more than your initial deposit.
        </p>
      </section>
    </PublicPage>
  );
}
