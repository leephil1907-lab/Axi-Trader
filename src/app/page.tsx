"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { AxiMark, Kicker, PublicPage } from "@/components/SiteChrome";
import HeroVideo from "@/components/HeroVideo";
import { CATEGORY_LABELS, categoryOf, useLiveMarkets } from "@/lib/useLiveMarkets";

type PlatformStats = {
  markets: { live: boolean; instruments: number; categories: string[]; latestQuoteAt: string | null };
  funding: { methodTypes: string[]; regions: string[] };
};

function fmtPrice(price: number) {
  if (!Number.isFinite(price)) return "—";
  const digits = price < 10 ? 5 : 2;
  return price.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Live market ticker strip — real provider quotes only. */
function MarketStrip() {
  const { quotes, live, loading, error } = useLiveMarkets(20_000);
  const featured = useMemo(() => {
    const order = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "US500", "US30", "NAS100", "BTCUSD", "USOIL", "XAGUSD"];
    const bySymbol = new Map(quotes.map((q) => [q.symbol, q]));
    const picked = order.map((symbol) => bySymbol.get(symbol)).filter(Boolean) as typeof quotes;
    return [...picked, ...quotes.filter((q) => !order.includes(q.symbol))].slice(0, 10);
  }, [quotes]);

  if (loading) {
    return (
      <section aria-label="Market prices" className="border-y border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 text-[12px] text-[#6c6f70]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#e4002e]" /> Connecting to the market data provider…
          </div>
        </div>
      </section>
    );
  }

  if (!live || featured.length === 0) {
    return (
      <section aria-label="Market prices" className="border-y border-[#e5e3df] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-[12px] text-[#6c6f70]">Live market prices are not available right now{error ? ` — ${error}` : ""}. Prices appear here as soon as the provider responds.</p>
          <Link href="/markets/" className="text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Market information <ArrowRight className="inline h-3 w-3" /></Link>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Live market prices" className="border-y border-[#e5e3df] bg-white">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3">
          <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#54585a]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0f9d58]" /> Live prices
          </p>
          <Link href="/markets/" className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#e4002e]">View all markets</Link>
        </div>
        <ul className="grid grid-cols-2 divide-[#eeeae4] border-t border-[#eeeae4] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
          {featured.map((quote) => {
            const up = quote.changePercent >= 0;
            return (
              <li key={quote.symbol} className="border-b border-[#eeeae4] px-1 py-3.5 lg:border-b-0 lg:px-4">
                <p className="text-[11px] font-extrabold tracking-wide text-[#17191a]">{quote.symbol}</p>
                <p className="mt-1 flex items-center gap-2 font-mono text-[13px] font-semibold tabular-nums text-[#26282a]">
                  {fmtPrice(quote.price)}
                </p>
                <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>
                  {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * Product categories, matching the reference site's CFDs > Forex / Indices /
 * Shares / ETFs / Commodities / Crypto grouping, plus the perpetuals and spot
 * split the reference also uses.
 *
 * Descriptions deliberately avoid performance or spread figures: those belong to
 * `MARKET_DATA_URL` and `/pricing/`, not a marketing card.
 */
const PRODUCTS = [
  {
    kicker: "Forex",
    title: "Forex",
    body: "Major, minor and exotic currency pairs, priced from a connected market data provider.",
    href: "/markets/?category=forex",
    image: "/media/axi/products/forex.jpg",
    alt: "Forex currency pairs",
  },
  {
    kicker: "Indices",
    title: "Indices",
    body: "Benchmark equity indices, tradable long or short.",
    href: "/markets/?category=indices",
    image: "/media/axi/products/indices.jpg",
    alt: "Stock indices",
  },
  {
    kicker: "Shares",
    title: "Shares",
    body: "Leading global companies as CFDs, subject to instrument availability.",
    href: "/markets/?category=shares",
    image: "/media/axi/products/shares.jpg",
    alt: "Share CFDs",
  },
  {
    kicker: "ETFs",
    title: "ETFs",
    body: "Exchange-traded funds tracking indices, sectors and themes.",
    href: "/markets/?category=shares",
    image: "/media/axi/products/etf.jpg",
    alt: "Exchange-traded funds",
  },
  {
    kicker: "Commodities",
    title: "Commodities",
    body: "Precious metals, base metals and energy markets.",
    href: "/markets/?category=metals",
    image: "/media/axi/products/commodities.jpg",
    alt: "Commodity markets",
  },
  {
    kicker: "Crypto",
    title: "Crypto",
    body: "Digital assets, traded around the clock, with spot and perpetual exposure.",
    href: "/markets/?category=crypto",
    image: "/media/axi/products/crypto.jpg",
    alt: "Cryptocurrency markets",
  },
  {
    kicker: "Perpetuals",
    title: "Perpetuals",
    body: "Perpetual contracts with no expiry date or rollover.",
    href: "/markets/",
    image: "/media/axi/products/perpetuals.jpg",
    alt: "Perpetual contracts",
  },
];

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);

  useEffect(() => {
    fetch("/api/stats/", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStats(data))
      .catch(() => setStats(null));
  }, []);

  const instrumentCount = stats?.markets.instruments ?? 0;
  const categoryCount = stats?.markets.categories.length ?? 0;
  const methodTypeCount = stats?.funding.methodTypes.length ?? 0;

  return (
    <PublicPage>
      {/* ---------- Hero: full-bleed media hero, as on the reference site ---------- */}
      <section className="bg-[#0b0b0c] text-white">
        <HeroVideo
          base="/media/axi/hero/climber"
          poster="/media/axi/hero/climber-poster.jpg"
          className="min-h-[560px] lg:min-h-[660px]"
          overlayClassName="bg-gradient-to-r from-[#0b0b0c] via-[#0b0b0c]/85 to-[#0b0b0c]/20"
        >
          <div className="mx-auto flex min-h-[560px] max-w-[1320px] items-center px-4 py-16 sm:px-6 lg:min-h-[660px] lg:px-8 lg:py-24">
            <div className="max-w-[760px]">
              <Kicker>Your edge in the markets</Kicker>
              <h1 className="mt-5 text-[38px] font-extrabold leading-[1.04] tracking-[-.04em] sm:text-[52px] lg:text-[60px]">
                Tight spreads.<br />Real prices.<br /><span className="text-[#e4002e]">Transparent execution.</span>
              </h1>
              <p className="mt-6 max-w-[520px] text-[15px] leading-7 text-white/65">
                One account for forex, indices, commodities, shares and crypto. Live pricing from a connected market data provider, funding reviewed by a real team, and a client portal where nothing is faked.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register/" className="inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c00026]">
                  Open account <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link href="/markets/" className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white transition hover:border-white/70">
                  View markets
                </Link>
              </div>
            </div>
          </div>
        </HeroVideo>

        {/* Live counts sit under the hero, from the real stats endpoint. */}
        <div className="border-t border-white/10">
          <div className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
            <dl className="flex flex-wrap gap-x-12 gap-y-5">
              {[
                { label: "Instruments priced live", value: stats ? (instrumentCount > 0 ? String(instrumentCount) : "—") : "…" },
                { label: "Asset classes", value: stats ? (categoryCount > 0 ? String(categoryCount) : "—") : "…" },
                { label: "Funding methods enabled", value: stats ? (methodTypeCount > 0 ? String(methodTypeCount) : "—") : "…" },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-[10px] font-bold uppercase tracking-[.14em] text-white/40">{item.label}</dt>
                  <dd className="mt-1 text-2xl font-extrabold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[10px] leading-4 text-white/30">
              Counts reflect what this deployment is actually serving now{stats?.markets.latestQuoteAt ? ` (latest quote ${new Date(stats.markets.latestQuoteAt).toUTCString()})` : ""}. They are not marketing figures.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- Workspace preview (the order ticket the hero used to carry) ---------- */}
      <section className="border-t border-[#e5e3df] bg-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[.95fr_1.05fr] lg:px-8 lg:py-20">
          <div>
            <Kicker>The workspace</Kicker>
            <h2 className="mt-4 max-w-[520px] text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              An order ticket that tells you when it cannot execute.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-[#54585a]">
              Balance, equity and free margin come from your account. The ticket checks your session, your verification status and whether a broker gateway is configured — before it accepts anything. When execution is unavailable, it says so instead of filling the order.
            </p>
            <ul className="mt-7 grid gap-3">
              {[
                "Live watchlist and prices from the connected provider",
                "Positions and trade history only from confirmed fills",
                "Funding reviewed by a person, with a full audit trail",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-[13px] font-semibold text-[#26282a]">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Check className="h-3 w-3" /></span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register/" className="rounded-[3px] bg-[#e4002e] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026]">Open account</Link>
              <Link href="/platforms/" className="rounded-[3px] border border-[#d8d5cf] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#17191a] hover:border-[#17191a]">See platforms</Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-[6px] border border-[#e5e3df] bg-[#0b0b0c] shadow-[0_30px_80px_rgba(0,0,0,.18)]">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[.04] px-5 py-3.5">
              <AxiMark tone="white" />
              <span className="rounded-full border border-white/15 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.14em] text-white/60">Web workspace</span>
            </div>
            <div className="grid grid-cols-[1.2fr_1fr] gap-3 p-4">
              <div className="space-y-2.5">
                {[
                  ["Balance", "Read from your account"],
                  ["Equity", "Including open positions"],
                  ["Free margin", "Available to trade"],
                ].map(([label, note]) => (
                  <div key={label} className="rounded-[4px] border border-white/10 bg-white/[.04] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-[.12em] text-white/45">{label}</p>
                    <p className="mt-1.5 text-[12px] font-semibold text-white/85">{note}</p>
                    <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full w-1/3 rounded-full bg-[#e4002e]" /></div>
                  </div>
                ))}
              </div>
              <div className="rounded-[4px] border border-white/10 bg-white/[.04] p-4">
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-white/45">Order ticket</p>
                <div className="mt-3 grid grid-cols-2 gap-1 rounded-[3px] bg-white/10 p-1 text-center text-[10px] font-extrabold uppercase tracking-wider">
                  <span className="rounded-[2px] bg-[#e4002e] py-2 text-white">Buy</span>
                  <span className="py-2 text-white/50">Sell</span>
                </div>
                <div className="mt-3 space-y-2">
                  {["Instrument", "Size", "Stop loss", "Take profit"].map((field) => (
                    <div key={field} className="rounded-[3px] border border-white/10 px-2.5 py-2">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-white/35">{field}</p>
                      <div className="mt-1.5 h-1 w-2/3 rounded bg-white/15" />
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[9px] leading-4 text-white/35">Orders execute only through a configured broker gateway.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MarketStrip />

      {/* ---------- Products ---------- */}
      <section className="bg-[#faf9f7]">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <Kicker>Trading edge</Kicker>
              <h2 className="mt-4 max-w-[640px] text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">
                Giving you more to trade your edge.
              </h2>
            </div>
            <Link href="/pricing/" className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">
              See pricing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCTS.map((product, index) => (
              <Link
                key={product.kicker}
                href={product.href}
                className={`group flex flex-col overflow-hidden rounded-[5px] border border-[#e5e3df] bg-white transition hover:border-[#e4002e]/60 hover:shadow-[0_18px_50px_rgba(0,0,0,.08)] ${
                  index === PRODUCTS.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""
                }`}
              >
                <div className="aspect-[4/5] overflow-hidden bg-[#0b0b0c]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.image} alt={product.alt} loading="lazy" width={668} height={836} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{product.kicker}</p>
                  <h3 className="mt-2.5 text-[19px] font-extrabold leading-6 tracking-[-.02em]">{product.title}</h3>
                  <p className="mt-2.5 flex-1 text-[13px] leading-6 text-[#54585a]">{product.body}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#17191a]">
                    Learn more <ArrowUpRight className="h-3.5 w-3.5 text-[#e4002e] transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Markets coverage table (real instruments) ---------- */}
      <MarketCoverage categories={stats?.markets.categories ?? []} />

      {/* ---------- Platforms ---------- */}
      <section className="bg-[#faf9f7]">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Kicker>Platforms</Kicker>
          <h2 className="mt-4 max-w-[560px] text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">Choose your platform.</h2>
          <p className="mt-4 max-w-[620px] text-[14px] leading-7 text-[#54585a]">
            The web workspace is part of this deployment. MetaTrader terminals appear here only when a broker gateway has been configured — we do not present a terminal that cannot execute.
          </p>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Axi web workspace", body: "Live watchlist, order ticket, positions and funding in the browser.", href: "/dashboard/", cta: "Open workspace", image: "/media/axi/platforms/app-ui.jpg", wide: false },
              { title: "MetaTrader 4", body: "Connect an MT4 account through a configured broker gateway.", href: "/platforms/#mt4", cta: "Platform status", image: "/media/axi/platforms/mt4.jpg", wide: true },
              { title: "MetaTrader 5", body: "Multi-asset terminal connectivity through the same gateway.", href: "/platforms/#mt5", cta: "Platform status", image: "/media/axi/platforms/mt5.jpg", wide: true },
              { title: "Copy trading", body: "Follow strategy providers, subject to provider availability.", href: "/copy-trading/", cta: "How it works", image: "/media/axi/people/app-chart.jpg", wide: false },
            ].map((card) => (
              <Link key={card.title} href={card.href} className="group flex flex-col overflow-hidden rounded-[5px] bg-[#0b0b0c] text-white transition hover:bg-[#16171a]">
                <div className="aspect-[16/10] overflow-hidden bg-[#111]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.image} alt="" loading="lazy" className={`h-full w-full transition duration-500 group-hover:scale-[1.03] ${card.wide ? "scale-[1.35] object-cover" : "object-cover"}`} />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-[17px] font-extrabold tracking-[-.02em]">{card.title}</h3>
                  <p className="mt-2.5 flex-1 text-[13px] leading-6 text-white/55">{card.body}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.14em]">
                    {card.cta} <ArrowRight className="h-3 w-3 text-[#e4002e] transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- How funding actually works ---------- */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
            <div>
              <Kicker>Funding</Kicker>
              <h2 className="mt-4 text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">Deposits and withdrawals that are actually reviewed.</h2>
              <p className="mt-4 max-w-[540px] text-[14px] leading-7 text-[#54585a]">
                No browser-side balance edits and no automatic credits. Every funding request is stored server-side and only an authorised reviewer or a verified payment-provider webhook can complete it.
              </p>
              <ul className="mt-7 grid gap-3">
                {[
                  "Funding methods are enabled per region by the operator",
                  "Requests are recorded as pending with a full audit trail",
                  "Approval applies a row-locked, idempotent balance change",
                  "Withdrawals are capped by your available balance",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[13px] font-semibold text-[#26282a]">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Check className="h-3 w-3" /></span>
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/deposit/" className="rounded-[3px] bg-[#17191a] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-black">Add funds</Link>
                <Link href="/pricing/" className="rounded-[3px] border border-[#d8d5cf] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#17191a] hover:border-[#17191a]">Fees & spreads</Link>
              </div>
            </div>
            <div className="rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6 sm:p-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#54585a]">Funding request lifecycle</p>
              <ol className="mt-5 space-y-0">
                {[
                  ["Submitted", "Stored server-side as pending. Your balance does not change."],
                  ["Verified", "Payment checked by the operator, or confirmed by a signed provider webhook."],
                  ["Completed", "Balance updated once, with an audit record. Repeat approvals do nothing."],
                ].map(([title, body], index) => (
                  <li key={title} className="relative border-l border-[#d8d5cf] pb-6 pl-6 last:pb-0">
                    <span className="absolute -left-[7px] top-0 grid h-3.5 w-3.5 place-items-center rounded-full border-2 border-[#e4002e] bg-white" />
                    <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#e4002e]">0{index + 1}</p>
                    <p className="mt-1 text-[14px] font-extrabold">{title}</p>
                    <p className="mt-1 text-[12px] leading-5 text-[#54585a]">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Session coverage band (reference: "TradFi Markets round-the-clock") ---------- */}
      <section className="bg-[#0b0b0c] text-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div>
            <Kicker>Round the clock</Kicker>
            <h2 className="mt-4 text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Outside the session, not outside the account.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-white/60">
              Crypto streams around the clock; forex, indices and commodities follow their own trading sessions. When the provider's prices stop moving, this site says so instead of showing a frozen quote as if it were live — so you always know which markets are actually open.
            </p>
            <Link href="/markets/" className="mt-7 inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] transition hover:border-white/70">
              View all markets <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-hidden rounded-[6px] border border-white/10 bg-[#111]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/axi/platforms/trading-247.jpg" alt="Trading clock" loading="lazy" width={2000} height={652} className="h-full w-full object-cover" />
          </div>
        </div>
      </section>

      {/* ---------- Partnership ---------- */}
      <section className="border-y border-[#e5e3df] bg-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_.85fr] lg:px-8 lg:py-20">
          <div className="order-2 overflow-hidden rounded-[6px] lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/axi/mancity/banner.jpg" alt="Axi partnership" loading="lazy" width={2264} height={1000} className="h-full w-full object-cover" />
          </div>
          <div className="order-1 lg:order-2">
            <div className="flex items-center gap-3">
              {/* The partner mark is white-on-transparent, so it needs a dark chip. */}
              <span className="inline-flex items-center rounded-[3px] bg-[#0b0b0c] px-3 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/media/axi/icons/mancity.svg" alt="Manchester City" className="h-4 w-auto" />
              </span>
              <Kicker>Partnership</Kicker>
            </div>
            <h2 className="mt-4 text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Passion for the edge, on and off the pitch.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-[#54585a]">
              Axi has partnered with eight-time Premier League champions Manchester City since 2020. The same discipline that wins matches — preparation, consistency, risk control — is what trading requires.
            </p>
            <Link href="/about/" className="mt-7 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">
              About Axi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="border-t border-[#e5e3df] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">Ready when you are</p>
            <h2 className="mt-2.5 text-[30px] font-extrabold tracking-[-.03em] sm:text-[38px]">Open an account and verify your identity.</h2>
            <p className="mt-3 max-w-[560px] text-[13px] leading-6 text-[#54585a]">Registration takes a few minutes. Live trading stays locked until compliance verifies your documents — that gate cannot be bypassed by design.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register/" className="rounded-[3px] bg-[#e4002e] px-7 py-4 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026]">Open account</Link>
            <Link href="/login/" className="rounded-[3px] border border-[#d8d5cf] px-7 py-4 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#17191a] hover:border-[#17191a]">Client login</Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}

/** Instrument coverage by asset class, counted from the live provider response. */
function MarketCoverage({ categories }: { categories: string[] }) {
  const { quotes, live, loading } = useLiveMarkets(60_000);

  const rows = useMemo(() => {
    const order = ["forex", "metals", "energy", "indices", "crypto", "shares"] as const;
    return order
      .map((category) => ({
        category,
        label: CATEGORY_LABELS[category],
        symbols: quotes.filter((quote) => categoryOf(quote.symbol) === category).map((quote) => quote.symbol),
      }))
      .filter((row) => row.symbols.length > 0);
  }, [quotes]);

  return (
    <section className="border-y border-[#e5e3df] bg-white">
      <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <Kicker>Market coverage</Kicker>
        <div className="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <h2 className="max-w-[620px] text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">Exactly which instruments this deployment prices.</h2>
          <Link href="/markets/" className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Full instrument list <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>

        {loading ? (
          <p className="mt-8 flex items-center gap-2 text-[13px] text-[#54585a]"><span className="h-2 w-2 animate-pulse rounded-full bg-[#e4002e]" /> Loading the live instrument list…</p>
        ) : !live || rows.length === 0 ? (
          <p className="mt-8 text-[13px] text-[#54585a]">The instrument list appears once the market data provider responds. We do not publish a static list that the platform cannot price.</p>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-[5px] border border-[#e5e3df]">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="bg-[#faf9f7] text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
                  <th className="px-5 py-3.5">Asset class</th>
                  <th className="px-5 py-3.5">Instruments</th>
                  <th className="px-5 py-3.5 text-right">Count</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.category} className="border-t border-[#eeeae4]">
                    <td className="px-5 py-4 text-[13px] font-extrabold">{row.label}</td>
                    <td className="px-5 py-4 text-[12px] font-medium text-[#54585a]">
                      <Link href={`/markets/?category=${row.category}`} className="hover:text-[#e4002e]">
                        {row.symbols.slice(0, 12).join(" · ")}{row.symbols.length > 12 ? ` · +${row.symbols.length - 12} more` : ""}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-[13px] font-bold tabular-nums">{row.symbols.length}</td>
                  </tr>
                ))}
                <tr className="border-t border-[#e5e3df] bg-[#faf9f7]">
                  <td className="px-5 py-4 text-[12px] font-extrabold uppercase tracking-wide">Total</td>
                  <td className="px-5 py-4 text-[12px] text-[#54585a]">Across {rows.length} asset {rows.length === 1 ? "class" : "classes"}</td>
                  <td className="px-5 py-4 text-right font-mono text-[13px] font-extrabold tabular-nums">{quotes.length}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[10px] text-[#8a8d8e]"><Minus className="h-3 w-3" /> Availability depends on the connected market data provider and instrument configuration.</p>
        {categories.length > 0 && <span className="sr-only">Asset classes reported by the platform: {categories.join(", ")}</span>}
      </div>
    </section>
  );
}
