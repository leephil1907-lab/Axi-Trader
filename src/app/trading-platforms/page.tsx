import Link from "next/link";
import { ArrowRight, Check, Download, Monitor, Smartphone, Sparkles } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { executionConfigured } from "@/lib/broker";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trading platforms",
  description: "The Axi web workspace, MetaTrader 4, MetaTrader 5 and copy trading — each with its real configuration state.",
};

/**
 * Platform hub.
 *
 * The reference site lists four platforms. This page lists the same four, one
 * card each, and adds a status line drive by server configuration so the reader
 * can tell what this deployment would actually run.
 */
export default function TradingPlatformsPage() {
  const gateway = executionConfigured();

  const platforms = [
    {
      id: "axi-trading-platform",
      icon: Smartphone,
      eyebrow: "Web and mobile",
      name: "Axi trading platform",
      body: "The browser workspace plus the mobile companion. Live watchlist, order ticket, positions, funding and security in one shell.",
      points: ["Works in any modern browser", "Live prices from the connected provider", "Identity and funding gates stated on the ticket"],
      href: "/dashboard/",
      cta: "Open workspace",
      live: true,
    },
    {
      id: "metatrader-4",
      icon: Monitor,
      eyebrow: "Windows, macOS, web",
      name: "MetaTrader 4",
      body: "The long-standing terminal for forex and CFDs. Expert Advisors, custom indicators and Autochartist if your broker enables them.",
      points: ["Broker-issued login, server and password", "Expert Advisor support", "WebTrader available from the browser"],
      href: "/mt4-webtrader/",
      cta: gateway ? "Open MT4 status" : "See connection status",
      live: gateway,
    },
    {
      id: "metatrader-5",
      icon: Monitor,
      eyebrow: "Windows, macOS, web",
      name: "MetaTrader 5",
      body: "Multi-asset terminal with deeper charting, the strategy tester and more timeframes than MT4.",
      points: ["Multi-asset account", "Strategy tester and EA support", "Connection name shown in your welcome email"],
      href: "/mt5-webtrader/",
      cta: gateway ? "Open MT5 status" : "See connection status",
      live: gateway,
    },
    {
      id: "copy-trading",
      icon: Sparkles,
      eyebrow: "iOS and Android",
      name: "Copy trading",
      body: "Mirror another trader's positions on your own account. Exposure stays yours; the strategy provider only sends the instructions.",
      points: ["You keep control of size and stops", "No performance figure we cannot source", "Provider-dependent, and labelled as such"],
      href: "/copy-trading/",
      cta: "How it works",
      live: null,
    },
  ];

  return (
    <PublicPage active="Platforms">
      <section className="bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Trading platforms</Kicker>
          <h1 className="mt-4 max-w-[860px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[48px]">
            Choose your platform.<br />
            <span className="text-[#939699]">The app, MT4, MT5 or copy trading.</span>
          </h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            All four run off the same account and the same balance. Each card below carries this deployment&rsquo;s real
            connection state, so a terminal that cannot route an order says so before you download it.
          </p>
        </div>
      </section>

      <section className="border-y border-[#eef0f1] bg-[#f9f9f9]">
        <div className="mx-auto grid max-w-[1320px] gap-4 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8">
          {platforms.map((platform) => (
            <article key={platform.id} id={platform.id} className="scroll-mt-24 rounded-[5px] border border-[#eef0f1] bg-white p-7">
              <div className="flex items-start justify-between gap-4">
                <span className="grid h-11 w-11 place-items-center rounded-[4px] bg-[#131315] text-white"><platform.icon className="h-5 w-5" /></span>
                {platform.live === null ? (
                  <span className="rounded-full bg-[#f4f5f6] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#54595e]">Provider dependent</span>
                ) : platform.live ? (
                  <span className="rounded-full bg-[#eef7f0] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0f7a44]">Configured</span>
                ) : (
                  <span className="rounded-full bg-[#fff9ed] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8a6d00]">Not configured</span>
                )}
              </div>
              <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">{platform.eyebrow}</p>
              <h2 className="mt-1 text-[24px] font-normal tracking-[-.025em]">{platform.name}</h2>
              <p className="mt-2 text-[13px] leading-6 text-[#54595e]">{platform.body}</p>
              <ul className="mt-4 grid gap-2">
                {platform.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[12px] leading-6 text-[#242528]">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{point}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link href={platform.href} className="inline-flex items-center gap-2 text-[13.5px] font-bold text-[#e4002e]">
                  {platform.cta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {platform.id !== "axi-trading-platform" && (
                  <Link href="/platforms/" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#54595e] hover:text-[#131315]">
                    <Download className="h-3.5 w-3.5" /> Download options
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 rounded-[5px] border border-[#eef0f1] p-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="text-[22px] font-normal tracking-[-.02em]">One account across all four</h2>
            <p className="mt-2 max-w-[680px] text-[13px] leading-6 text-[#54595e]">
              Your balance, positions and verification status are shared. Open the workspace on a laptop, then pick up
              the same account in a terminal — or copy a strategy into it. Funding and withdrawals go through the same
              review either way.
            </p>
          </div>
          <Link href="/register/" className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white hover:bg-[#b20024]">
            Open account <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
