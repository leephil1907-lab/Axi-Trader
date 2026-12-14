import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, Clock3, Gauge, Layers3, Percent, ShieldCheck } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { executionConfigured } from "@/lib/broker";
import { CATEGORIES, instrumentsIn } from "@/lib/markets-catalogue";
import { LiveMarketStrip } from "@/components/market/LiveMarketStrip";

export const metadata = {
  title: "Trade CFDs across global markets",
  description: "Forex, indices, commodities, shares and crypto on one account. Live pricing, transparent execution status and a demo tour.",
};

export default function TradePage() {
  const gateway = executionConfigured();
  const total = CATEGORIES.reduce((sum, category) => sum + instrumentsIn(category.id).length, 0);

  return (
    <PublicPage active="Trade">
      {/* Hero — dark, media-led, matching the reference's /trade landing. */}
      <section className="relative overflow-hidden bg-[#090a0d] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-32 h-[520px] w-[520px] rounded-full bg-[#e4002e]/20 blur-3xl" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Kicker>Trade</Kicker>
          <h1 className="mt-5 max-w-[820px] text-[38px] font-normal leading-[1.04] tracking-[-.04em] sm:text-[52px] lg:text-[60px]">
            Trade CFDs across global markets.<br />
            <span className="text-white/45">One account.</span>
          </h1>
          <p className="mt-6 max-w-[620px] text-[15px] leading-7 text-white/65">
            {total} instruments priced from a connected market data provider, split across six asset classes.
            Every price on this page is the price the platform is serving right now — not a marketing figure.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]">
              Open account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/login/?redirect=/trading/%3Fdemo%3D1" className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium text-white transition hover:border-white/70">
              Try free demo
            </Link>
          </div>

          <dl className="mt-12 grid max-w-[820px] gap-6 border-t border-white/10 pt-8 sm:grid-cols-4">
            {[
              { label: "Instruments", value: String(total) },
              { label: "Asset classes", value: String(CATEGORIES.length) },
              { label: "Execution gateway", value: gateway ? "Configured" : "Not configured" },
              { label: "Pricing source", value: "Live provider" },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-[10px] font-bold uppercase tracking-[.14em] text-white/40">{item.label}</dt>
                <dd className="mt-1 text-[22px] font-extrabold tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <LiveMarketStrip />

      {/* Account tiers, mirroring the reference's Standard / Premium split. */}
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Kicker>Account types</Kicker>
          <h2 className="mt-4 max-w-[720px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
            Two ways to pay for execution.
          </h2>
          <p className="mt-4 max-w-[640px] text-[14px] leading-7 text-[#54595e]">
            Both accounts get the same platform, the same markets and the same execution. The difference is where the
            cost sits: inside the spread, or split between a tighter spread and a commission per lot.
          </p>

          <div className="mt-9 grid gap-4 lg:grid-cols-2">
            {[
              {
                name: "Standard",
                icon: Percent,
                headline: "Spread only. No commission.",
                body: "Costs are inside the spread, so the number you see quoted is the number you pay to enter. Easiest account to reason about.",
                points: ["Commission-free execution", "Spreads from the provider's quoted book", "Minimum deposit set by the funding method you choose"],
                href: "/trading-accounts/",
              },
              {
                name: "Pro",
                icon: Gauge,
                headline: "Raw spread plus commission.",
                body: "Pricing comes closer to the interbank book and a separate commission is charged per lot. Suited to volume.",
                points: ["Raw-spread pricing", "Commission charged per standard lot", "Same platform, same markets, same funding"],
                href: "/trading-accounts/",
              },
            ].map((tier) => (
              <article key={tier.name} className="rounded-[5px] border border-[#eef0f1] bg-white p-7">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-[4px] bg-[#fdf0f2] text-[#e4002e]"><tier.icon className="h-5 w-5" /></span>
                  <h3 className="text-[20px] font-extrabold tracking-[-.02em]">{tier.name} account</h3>
                </div>
                <p className="mt-4 text-[15px] font-semibold">{tier.headline}</p>
                <p className="mt-2 text-[13px] leading-6 text-[#54595e]">{tier.body}</p>
                <ul className="mt-4 grid gap-2">
                  {tier.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-[12.5px] text-[#242528]">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{point}
                    </li>
                  ))}
                </ul>
                <Link href={tier.href} className="mt-6 inline-flex items-center gap-2 text-[13.5px] font-bold text-[#e4002e]">
                  Compare account types <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Asset classes — each links to its own market page. */}
      <section className="bg-[#f9f9f9]">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Kicker>Markets</Kicker>
          <h2 className="mt-4 max-w-[760px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
            Discover the markets you can trade.
          </h2>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((category) => {
              const instruments = instrumentsIn(category.id);
              return (
                <Link
                  key={category.id}
                  href={`/trade/markets/${category.slug}/`}
                  className="group rounded-[5px] border border-[#eef0f1] bg-white p-6 transition hover:border-[#131315]"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{category.short}</p>
                    <span className="text-[10px] font-bold text-[#939699] tabular-nums">{instruments.length} {category.unit}</span>
                  </div>
                  <h3 className="mt-3 text-[22px] font-normal tracking-[-.02em]">{category.label}</h3>
                  <p className="mt-2 text-[12.5px] leading-6 text-[#54595e]">{category.blurb}</p>
                  <p className="mt-4 flex flex-wrap gap-1.5">
                    {instruments.slice(0, 4).map((instrument) => (
                      <span key={instrument.symbol} className="rounded-[2px] bg-[#f4f5f6] px-2 py-1 font-mono text-[10px] font-bold text-[#393b40]">{instrument.symbol}</span>
                    ))}
                    {instruments.length > 4 && <span className="px-1 py-1 text-[10px] font-bold text-[#939699]">+{instruments.length - 4}</span>}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#131315]">
                    View {category.label.toLowerCase()} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Execution honesty band — the reference's "fast execution" claim, stated as a fact about this deployment. */}
      <section className="bg-[#090a0d] text-white">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:px-8 lg:py-20">
          <div>
            <Kicker>Execution</Kicker>
            <h2 className="mt-4 text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Diversify with fast execution.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-white/60">
              Orders are only filled when a broker execution gateway is configured and the market is open. When either
              is missing, the ticket tells you which gate is closed instead of simulating a fill.
            </p>
            <div className={`mt-7 inline-flex items-center gap-2 rounded-[3px] border px-4 py-2.5 text-[11px] font-bold ${gateway ? "border-[#1d5c3a] bg-[#0f2f20] text-[#6fe0a4]" : "border-[#5c4a12] bg-[#2b2410] text-[#f0cc63]"}`}>
              {gateway ? <BadgeCheck className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Execution gateway: {gateway ? "configured" : "not configured in this deployment"}
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Clock3, title: "Sessions, not promises", body: "Each instrument carries its own open and close, and the ticket refuses a market that is shut." },
              { icon: Layers3, title: "One balance, every class", body: "Margin is tracked against the whole account, so a hedge across two classes nets out." },
              { icon: Gauge, title: "Leverage with a margin call", body: "Free margin and margin level are computed from your positions, not estimated." },
              { icon: ShieldCheck, title: "Verified before funded", body: "Deposits and withdrawals stay locked until identity verification is approved." },
            ].map((item) => (
              <li key={item.title} className="rounded-[5px] border border-white/10 bg-white/[.03] p-5">
                <item.icon className="h-4 w-4 text-[#f5c842]" />
                <p className="mt-3 text-[14px] font-bold">{item.title}</p>
                <p className="mt-1.5 text-[12.5px] leading-6 text-white/55">{item.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Risk + CTA */}
      <section className="border-t border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 text-center sm:px-6 lg:px-8">
          <h2 className="mx-auto max-w-[760px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
            Get started with CFD trading.
          </h2>
          <p className="mx-auto mt-4 max-w-[620px] text-[13px] leading-6 text-[#54595e]">
            CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. Make sure
            you understand how they work and whether you can afford the risk.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-7 py-4 text-[14px] font-medium text-white hover:bg-[#b20024]">
              Open account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/trading-accounts/" className="inline-flex items-center gap-2 rounded-[3px] border border-[#c4c8cc] px-7 py-4 text-[14px] font-medium hover:border-[#131315]">
              Compare accounts
            </Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
