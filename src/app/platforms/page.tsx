import Link from "next/link";
import { ArrowRight, Check, Monitor, Smartphone, Users, X } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { executionConfigured } from "@/lib/broker";

export const dynamic = "force-dynamic";

export default function PlatformsPage() {
  const gateway = executionConfigured();

  const platforms = [
    {
      id: "app",
      icon: Smartphone,
      name: "Axi web workspace",
      status: "available" as const,
      body: "The browser workspace in this deployment: live watchlist, order ticket, positions and funding. It requires identity verification and a configured execution gateway before it will place an order.",
      points: ["Live prices from the market data provider", "Account-level watchlist", "Deposit and withdrawal requests with review trail"],
      href: "/dashboard/",
      cta: "Open workspace",
    },
    {
      id: "mt4",
      icon: Monitor,
      name: "MetaTrader 4",
      status: gateway ? ("available" as const) : ("not-configured" as const),
      body: gateway
        ? "An execution gateway is configured for this deployment. Connect your broker-issued MT4 credentials to trade from the terminal."
        : "MetaTrader 4 is not connected in this deployment. The platform will not present a terminal that cannot route orders to a broker.",
      points: ["Uses broker-issued MT4 credentials", "Terminal accounts are separate from the web workspace", "Order routing requires the execution gateway"],
      href: "/mt4-webtrader/",
      cta: gateway ? "Open MT4 status" : "See connection status",
    },
    {
      id: "mt5",
      icon: Monitor,
      name: "MetaTrader 5",
      status: gateway ? ("available" as const) : ("not-configured" as const),
      body: gateway
        ? "An execution gateway is configured for this deployment. Connect your broker-issued MT5 credentials to trade from the terminal."
        : "MetaTrader 5 is not connected in this deployment. The platform will not present a terminal that cannot route orders to a broker.",
      points: ["Multi-asset terminal connectivity", "Broker-issued server and account number", "Order routing requires the execution gateway"],
      href: "/mt5-webtrader/",
      cta: gateway ? "Open MT5 status" : "See connection status",
    },
    {
      id: "copy",
      icon: Users,
      name: "Copy trading",
      status: "provider-dependant" as const,
      body: "Copy trading depends on a connected strategy provider. Strategies, returns and follower counts are shown only when the provider reports them.",
      points: ["You keep control of exposure", "Positions are placed on your own account", "No invented performance figures"],
      href: "/copy-trading/",
      cta: "How it works",
    },
  ];

  return (
    <PublicPage active="Platforms">
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Platforms</Kicker>
          <h1 className="mt-4 max-w-[760px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[48px]">Choose the platform this deployment can actually run.</h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54585a]">
            Each card below reflects live configuration, not a brochure promise. If a terminal or provider is not connected, you will see that here rather than a link that leads nowhere.
          </p>
          <div className={`mt-7 inline-flex items-center gap-2 rounded-[3px] border px-4 py-2.5 text-[11px] font-bold ${gateway ? "border-[#cde7d4] bg-[#eef7f0] text-[#0f7a44]" : "border-[#f0dfb5] bg-[#fff9ed] text-[#8a6d00]"}`}>
            {gateway ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
            Broker execution gateway: {gateway ? "configured" : "not configured"}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          {platforms.map(({ id, icon: Icon, name, status, body, points, href, cta }) => (
            <article key={id} id={id} className="scroll-mt-24 rounded-[5px] border border-[#e5e3df] bg-white p-7">
              <div className="flex items-start justify-between gap-4">
                <span className="grid h-11 w-11 place-items-center rounded-[4px] bg-[#f0ede7] text-[#17191a]"><Icon className="h-5 w-5" /></span>
                <span className={`rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] ${
                  status === "available" ? "bg-[#eef7f0] text-[#0f7a44]" : status === "not-configured" ? "bg-[#fff9ed] text-[#8a6d00]" : "bg-[#f0ede7] text-[#54585a]"
                }`}>
                  {status === "available" ? "Configured" : status === "not-configured" ? "Not configured" : "Provider dependant"}
                </span>
              </div>
              <h2 className="mt-5 text-[20px] font-extrabold tracking-[-.02em]">{name}</h2>
              <p className="mt-2 text-[13px] leading-6 text-[#54585a]">{body}</p>
              <ul className="mt-4 grid gap-2">
                {points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[12px] font-medium text-[#26282a]">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{point}
                  </li>
                ))}
              </ul>
              <Link href={href} className="mt-6 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">
                {cta} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>
      </section>
    </PublicPage>
  );
}
