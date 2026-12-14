"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { AxiMark, Kicker, PublicPage } from "@/components/SiteChrome";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { SectionHeading } from "@/components/home/SectionHeading";
import { CategoryRail } from "@/components/home/CategoryRail";
import { LiveMarketStrip } from "@/components/market/LiveMarketStrip";
import { CATEGORIES, INSTRUMENT_INFO } from "@/lib/markets-catalogue";
import { ARTICLES_SORTED } from "@/lib/articles";
import { useViewer } from "@/lib/use-viewer";

type PlatformStats = {
  markets: {
    live: boolean;
    instruments: number;
    catalogueInstruments?: number;
    catalogueCategories?: string[];
    categories: string[];
    latestQuoteAt: string | null;
  };
  funding: { methodTypes: string[]; regions: string[] };
};

export default function HomePage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  // A signed-in visitor is a customer, not a prospect: the sign-up CTAs below
  // resolve to their workspace instead of asking them to register again.
  const { viewer, ready } = useViewer();
  const signedIn = ready && Boolean(viewer);

  useEffect(() => {
    fetch("/api/stats/", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStats(data))
      .catch(() => setStats(null));
  }, []);

  // The catalogue is compiled in, so these two are known before any request is
  // made. Rendering them from the fetch meant the first paint showed dashes and
  // then swapped — the number was never actually unknown.
  const instrumentCount = INSTRUMENT_INFO.length;
  const categoryCount = CATEGORIES.length;
  const methodTypeCount = stats?.funding.methodTypes.length ?? 0;

  return (
    <PublicPage>
      {/* ---------- 01–05 numbered hero carousel, as on the reference homepage ---------- */}
      <HeroCarousel
        slides={[
          {
            eyebrow: "AI tools built for how you trade",
            title: ["AI tools built for", "how you trade"],
            accent: "",
            body: "Ask the assistant about a market or your own positions, and read the answer next to the data it came from. It answers from this platform, not from a script.",
            primary: { label: "Analyse my portfolio", href: "/trading/" },
            secondary: { label: "See the tools", href: "/trading-tools/" },
            poster: "/media/axi/people/app-hand.jpg",
          },
          {
            eyebrow: "Your edge in the markets",
            title: ["Tight spreads.", "Real prices.", "Unmatched execution."],
            accent: "",
            body: "One account for forex, indices, commodities, shares and crypto, priced live from a connected provider. Every figure on this site comes from what the platform is actually serving.",
            primary: { label: "Open account", href: "/register/" },
            secondary: { label: "View all markets", href: "/trade/markets/" },
            poster: "/media/axi/hero/climber-poster.jpg",
            video: "/media/axi/hero/climber",
          },
          {
            eyebrow: "Axi copy trading",
            title: ["Automate.", "Imitate. Copy trade."],
            accent: "",
            body: "Mirror another trader's positions on your own account. Sizing and stops stay yours, and we publish no performance number we cannot source.",
            primary: { label: "How copy trading works", href: "/copy-trading/" },
            secondary: { label: "Open account", href: "/register/" },
            poster: "/media/axi/hero/traders-poster.jpg",
            video: "/media/axi/hero/traders",
          },
          {
            eyebrow: "Introducing TradFi perpetuals",
            title: ["Round-the-clock trading", "with no expiry dates."],
            accent: "",
            body: "Perpetual contracts on the assets you already follow, with no rollover and no expiry. Session hours and funding rates are stated on each market page.",
            primary: { label: "Open account", href: "/register/" },
            secondary: { label: "Explore markets", href: "/trade/markets/" },
            poster: "/media/axi/platforms/trading-247.jpg",
          },
          {
            eyebrow: "Axi trading platforms",
            title: ["Choose your platform.", "The app, MT4, MT5", "or copy trading."],
            accent: "",
            body: "One balance across all four. Each platform card shows this deployment's real connection state, so a terminal that cannot route an order says so up front.",
            primary: { label: "Open account", href: "/register/" },
            secondary: { label: "Compare platforms", href: "/trading-platforms/" },
            poster: "/media/axi/platforms/app-ui.jpg",
          },
        ]}
      />

      {/* Live ticker, directly under the hero as on the reference site. */}
      <LiveMarketStrip limit={8} />

      {/* ---------- Trading products: the three-way split from the reference ---------- */}
      <section id="why" className="scroll-mt-[70px] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <SectionHeading
            kicker="Trading products"
            title={<>CFDs, crypto perpetuals and spot. All in one account.</>}
            action={signedIn ? { label: "Go to dashboard", href: "/dashboard/" } : { label: "Open account", href: "/register/" }}
          />
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            Three ways to take exposure, one balance and one verification. Each product below links to the asset classes
            it covers, so you can see the instruments before you commit.
          </p>
          <div className="mt-9 grid gap-4 lg:grid-cols-3">
            {[
              { kicker: "CFDs", title: "FX. Indices. Shares. Razor-sharp spreads.", body: "One account for every major market. Trade forex, indices, shares, commodities and energy, priced from the provider's quoted book.", href: "/trade/markets/forex/", image: "/media/axi/products/forex.jpg", cta: "Trade CFDs" },
              { kicker: "Crypto perpetuals", title: "Crypto futures that never expire.", body: "Perpetual contracts on the major digital assets. No expiry, no wallet, no custody — and the funding mechanism is explained before you trade.", href: "/blog/perpetual-futures-vs-cfds/", image: "/media/axi/products/perpetuals.jpg", cta: "How perps work" },
              { kicker: "Spot exposure", title: "Spot it. Track it. Understand it.", body: "Spot-referenced crypto pricing on a round-the-clock session. Read exactly how this deployment quotes it and where the asset stops being a CFD.", href: "/trade/markets/crypto/", image: "/media/axi/products/crypto.jpg", cta: "View crypto markets" },
            ].map((product) => (
              <Link key={product.kicker} href={product.href} className="group flex flex-col overflow-hidden rounded-[5px] border border-[#eef0f1] bg-white transition hover:border-[#e4002e]/60">
                <div className="aspect-[16/10] overflow-hidden bg-[#090a0d]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{product.kicker}</p>
                  <h3 className="mt-2.5 text-[19px] font-normal leading-6 tracking-[-.02em]">{product.title}</h3>
                  <p className="mt-2.5 flex-1 text-[13px] leading-6 text-[#54595e]">{product.body}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-[13.5px] font-bold text-[#131315]">
                    {product.cta} <ArrowRight className="h-3.5 w-3.5 text-[#e4002e] transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <CategoryRail />

      {/* ---------- Platform picker with real configuration state ---------- */}
      <section className="bg-[#f9f9f9]">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <SectionHeading
            kicker="Axi trading platforms"
            title={<>Choose your platform. The app, MT4, MT5 or copy trading.</>}
            action={{ label: "Compare all four", href: "/trading-platforms/" }}
          />
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: "Axi trading platform", body: "The browser workspace: live watchlist, order ticket, positions and funding.", href: "/dashboard/", cta: "Open workspace", image: "/media/axi/platforms/app-ui.jpg" },
              { title: "MetaTrader 4", body: "The classic terminal. Broker-issued login; Expert Advisors and Autochartist.", href: "/trading-platforms/#metatrader-4", cta: "Platform status", image: "/media/axi/platforms/mt4.jpg" },
              { title: "MetaTrader 5", body: "Multi-asset charting, the strategy tester and more timeframes than MT4.", href: "/trading-platforms/#metatrader-5", cta: "Platform status", image: "/media/axi/platforms/mt5.jpg" },
              { title: "Axi copy trading", body: "Follow a strategy on your own account. Exposure stays yours.", href: "/copy-trading/", cta: "How it works", image: "/media/axi/people/app-chart.jpg" },
            ].map((card) => (
              <Link key={card.title} href={card.href} className="group flex flex-col overflow-hidden rounded-[5px] bg-[#090a0d] text-white transition hover:bg-[#16171a]">
                <div className="aspect-[16/10] overflow-hidden bg-[#111]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-[17px] font-extrabold tracking-[-.02em]">{card.title}</h3>
                  <p className="mt-2.5 flex-1 text-[13px] leading-6 text-white/55">{card.body}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-[13.5px] font-medium">
                    {card.cta} <ArrowRight className="h-3 w-3 text-[#e4002e] transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Funded trader programme (reference: AXI SELECT) ---------- */}
      <section className="bg-[#090a0d] text-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-20">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#f5c842]"><span className="mr-2">///</span>Funded trader program</p>
            <h2 className="mt-4 max-w-[560px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Free to join.<br />Funded when your edge shows.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-white/60">
              Start on your own live account and progress through five stages as your risk discipline and consistency
              hold up. Allocations follow a documented evaluation — not a sign-up bonus, and not a guarantee.
            </p>
            <dl className="mt-8 grid max-w-[520px] grid-cols-2 gap-x-8 gap-y-5 border-t border-white/10 pt-6">
              {[["Entry fee", "$0"], ["Stages", "05"], ["Verification", "Required"], ["Statistics", "Published, not invented"]].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[10px] font-bold uppercase tracking-[.14em] text-white/40">{label}</dt>
                  <dd className="mt-1 text-[18px] font-extrabold">
                    {value ?? <span className="skeleton-bar inline-block h-[18px] w-8 align-middle" aria-hidden="true" />}
                  </dd>
                </div>
              ))}
            </dl>
            <Link href="/funded-trader-program/" className="mt-8 inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]">
              Join the programme <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-hidden rounded-[6px] border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/axi/select/edge-score.jpg" alt="Edge score dashboard" loading="lazy" className="h-full w-full object-cover" />
          </div>
        </div>
      </section>

      {/* ---------- Live counts: measured, never marketing figures ---------- */}
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
          <dl className="grid gap-6 sm:grid-cols-4">
            {[
              { label: "Markets listed", value: String(instrumentCount) },
              { label: "Asset classes", value: String(categoryCount) },
              // Configuration, not catalogue: unknown until the API answers, so it
              // holds a placeholder rather than guessing.
              { label: "Funding methods enabled", value: stats ? String(methodTypeCount) : null },
              { label: "Funding regions", value: stats ? String(stats.funding.regions.length) : null },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-[10px] font-bold uppercase tracking-[.14em] text-[#939699]">{item.label}</dt>
                <dd className="mt-1 text-[26px] font-extrabold tabular-nums text-[#131315]">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[10px] leading-4 text-[#939699]">
            Counts reflect what this deployment is actually serving{stats?.markets.latestQuoteAt ? ` (latest quote ${new Date(stats.markets.latestQuoteAt).toUTCString()})` : ""}. They are not marketing figures.
          </p>
        </div>
      </section>

      {/* ---------- How funding actually works ---------- */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
            <div>
              <Kicker>Funding</Kicker>
              <h2 className="mt-4 text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">Deposits and withdrawals that are actually reviewed.</h2>
              <p className="mt-4 max-w-[540px] text-[14px] leading-7 text-[#54595e]">
                No browser-side balance edits and no automatic credits. Every funding request is stored server-side and only an authorised reviewer or a verified payment-provider webhook can complete it.
              </p>
              <ul className="mt-7 grid gap-3">
                {[
                  "Funding methods are enabled per region by the operator",
                  "Requests are recorded as pending with a full audit trail",
                  "Approval applies a row-locked, idempotent balance change",
                  "Withdrawals are capped by your available balance",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[13px] font-semibold text-[#242528]">
                    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Check className="h-3 w-3" /></span>
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/deposit/" className="rounded-[6px] bg-[#131315] px-6 py-3.5 text-[14px] font-medium text-white hover:bg-black">Add funds</Link>
                <Link href="/pricing/" className="rounded-[3px] border border-[#c4c8cc] px-6 py-3.5 text-[14px] font-medium text-[#131315] hover:border-[#131315]">Fees & spreads</Link>
              </div>
            </div>
            <div className="rounded-[5px] border border-[#eef0f1] bg-[#f9f9f9] p-6 sm:p-8">
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#54595e]">Funding request lifecycle</p>
              <ol className="mt-5 space-y-0">
                {[
                  ["Submitted", "Stored server-side as pending. Your balance does not change."],
                  ["Verified", "Payment checked by the operator, or confirmed by a signed provider webhook."],
                  ["Completed", "Balance updated once, with an audit record. Repeat approvals do nothing."],
                ].map(([title, body], index) => (
                  <li key={title} className="relative border-l border-[#c4c8cc] pb-6 pl-6 last:pb-0">
                    <span className="absolute -left-[7px] top-0 grid h-3.5 w-3.5 place-items-center rounded-full border-2 border-[#e4002e] bg-white" />
                    <p className="text-[14px] font-medium text-[#e4002e]">0{index + 1}</p>
                    <p className="mt-1 text-[14px] font-extrabold">{title}</p>
                    <p className="mt-1 text-[12px] leading-5 text-[#54595e]">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Session coverage band (reference: "TradFi Markets round-the-clock") ---------- */}
      <section className="bg-[#090a0d] text-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div>
            <Kicker>Round the clock</Kicker>
            <h2 className="mt-4 text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Outside the session, not outside the account.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-white/60">
              Crypto streams around the clock; forex, indices and commodities follow their own trading sessions. When the provider&apos;s prices stop moving, this site says so instead of showing a frozen quote as if it were live — so you always know which markets are actually open.
            </p>
            <Link href="/markets/" className="mt-7 inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium transition hover:border-white/70">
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
      <section className="border-y border-[#eef0f1] bg-white">
        <div className="mx-auto grid max-w-[1320px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_.85fr] lg:px-8 lg:py-20">
          <div className="order-2 overflow-hidden rounded-[6px] lg:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/axi/mancity/banner.jpg" alt="Axi partnership" loading="lazy" width={2264} height={1000} className="h-full w-full object-cover" />
          </div>
          <div className="order-1 lg:order-2">
            <div className="flex items-center gap-3">
              {/* The partner mark is white-on-transparent, so it needs a dark chip. */}
              <span className="inline-flex items-center rounded-[6px] bg-[#090a0d] px-3 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/media/axi/icons/mancity.svg" alt="Manchester City" className="h-4 w-auto" />
              </span>
              <Kicker>Partnership</Kicker>
            </div>
            <h2 className="mt-4 text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Passion for the edge, on and off the pitch.
            </h2>
            <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-[#54595e]">
              Axi has partnered with eight-time Premier League champions Manchester City since 2020. The same discipline that wins matches — preparation, consistency, risk control — is what trading requires.
            </p>
            <Link href="/about/" className="mt-7 inline-flex items-center gap-2 text-[14px] font-medium text-[#e4002e]">
              About Axi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Axi blog teaser, as on the reference homepage ---------- */}
      <section className="border-t border-[#eef0f1] bg-[#f9f9f9]">
        <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <SectionHeading
            kicker="Axi blog"
            title={<>Insights to sharpen your edge.</>}
            action={{ label: "All articles", href: "/blog/" }}
          />
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ARTICLES_SORTED.slice(0, 3).map((article) => (
              <Link key={article.slug} href={`/blog/${article.slug}/`} className="group flex flex-col rounded-[5px] border border-[#eef0f1] bg-white p-6 transition hover:border-[#131315]">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">{article.category}</p>
                <h3 className="mt-2.5 text-[17px] font-normal leading-snug tracking-[-.02em] transition group-hover:text-[#e4002e]">{article.title}</h3>
                <p className="mt-2 flex-1 text-[12.5px] leading-6 text-[#54595e]">{article.description}</p>
                <p className="mt-4 text-[11px] font-semibold text-[#939699]">{article.readingMinutes} min read · {article.author}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Risk disclosure band: the reference's closing statement ---------- */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 border-y border-[#eef0f1] py-10 lg:grid-cols-[1fr_1fr]">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#e4002e]"><span className="mr-2">///</span>Before you open an account</p>
              <h2 className="mt-4 max-w-[520px] text-[28px] font-normal leading-[1.1] tracking-[-.03em]">
                Trade CFDs, crypto and forex with a broker that publishes its gates.
              </h2>
            </div>
            <div>
              <p className="text-[12px] leading-6 text-[#54595e]">
                CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You
                should consider whether you understand how CFDs work and whether you can afford to take the high risk
                of losing your money. Between 74–89% of retail investor accounts lose money when trading CFDs with
                this provider. This site states every check the platform enforces — verification, session hours,
                execution gateway and funding review — rather than presenting them as friction to be removed.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/legal/#risk" className="inline-flex items-center gap-2 rounded-[3px] border border-[#c4c8cc] px-5 py-3 text-[13px] font-medium hover:border-[#131315]">
                  Read the risk disclosure
                </Link>
                <Link href={signedIn ? "/dashboard/" : "/register/"} className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-5 py-3 text-[13px] font-medium text-white hover:bg-[#b20024]">
                  {signedIn ? "Go to dashboard" : "Open account"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="border-t border-[#eef0f1] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{signedIn ? "Your workspace" : "Ready when you are"}</p>
            <h2 className="mt-2.5 text-[30px] font-normal tracking-[-.03em] sm:text-[38px]">
              {signedIn ? "Pick up where you left off." : "Open an account and verify your identity."}
            </h2>
            <p className="mt-3 max-w-[560px] text-[13px] leading-6 text-[#54595e]">
              {signedIn
                ? "Your balance, positions, funding requests and verification status are all in the dashboard."
                : "Registration takes a few minutes. Live trading stays locked until compliance verifies your documents — that gate cannot be bypassed by design."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {signedIn ? (
              <>
                <Link href="/dashboard/" className="rounded-[6px] bg-[#e4002e] px-7 py-4 text-[14px] font-medium text-white hover:bg-[#b20024]">Go to dashboard</Link>
                <Link href="/deposit/" className="rounded-[3px] border border-[#c4c8cc] px-7 py-4 text-[14px] font-medium text-[#131315] hover:border-[#131315]">Deposit funds</Link>
              </>
            ) : (
              <>
                <Link href="/register/" className="rounded-[6px] bg-[#e4002e] px-7 py-4 text-[14px] font-medium text-white hover:bg-[#b20024]">Open account</Link>
                <Link href="/login/" className="rounded-[3px] border border-[#c4c8cc] px-7 py-4 text-[14px] font-medium text-[#131315] hover:border-[#131315]">Client login</Link>
              </>
            )}
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
