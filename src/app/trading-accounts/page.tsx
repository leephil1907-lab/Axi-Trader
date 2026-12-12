import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "Account types", description: "Standard and Pro trading accounts: what differs and what does not." };

/**
 * Account types, served at AXI's own URL for this page (/trading-accounts).
 * The pricing comparison lives here now; /pricing keeps its #accounts anchor
 * pointing at this page so existing links still resolve.
 */

const ACCOUNTS = [
  {
    name: "Standard",
    tagline: "Straightforward pricing, no commission",
    points: ["Spreads built into the price", "No per-trade commission", "Suitable for most retail traders", "Same execution and funding rails"],
    highlight: false,
  },
  {
    name: "Pro",
    tagline: "Raw spreads plus commission",
    points: ["Raw interbank-style spreads", "Commission charged per lot", "For higher-volume traders", "Identical platform and funding"],
    highlight: true,
  },
];

const SHARED = [
  "The same order gateway and the same server-side risk controls",
  "The same funding methods, verification requirements and withdrawal rules",
  "The same instruments, sessions and holiday handling",
  "The same client portal, security controls and audit trail",
];

export default function AccountTypesPage() {
  return (
    <PublicPage active="Pricing">
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Account types</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Two pricing models. One platform.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            The account type changes how you pay for execution, not what the platform does. Spreads and commission are set by
            the operating entity and the connected liquidity — this page describes the structure rather than quoting figures it
            cannot verify.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {ACCOUNTS.map((account) => (
            <article key={account.name} className={`rounded-[5px] border p-7 ${account.highlight ? "border-[#17191a] bg-[#0b0b0c] text-white" : "border-[#e5e3df] bg-white"}`}>
              <p className={`text-[10px] font-extrabold uppercase tracking-[.18em] ${account.highlight ? "text-white/45" : "text-[#8a8d8e]"}`}>{account.name}</p>
              <h2 className="mt-2 text-[26px] font-extrabold tracking-[-.03em]">{account.name}</h2>
              <p className={`mt-1.5 text-[13px] ${account.highlight ? "text-white/60" : "text-[#54585a]"}`}>{account.tagline}</p>
              <ul className="mt-6 space-y-3">
                {account.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[12.5px] leading-6">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${account.highlight ? "text-[#f5c842]" : "text-[#0f9d58]"}`} />
                    <span className={account.highlight ? "text-white/80" : "text-[#3f4244]"}>{point}</span>
                  </li>
                ))}
              </ul>
              <Link href="/register/" className={`mt-7 inline-flex items-center gap-2 rounded-[3px] px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] ${account.highlight ? "bg-[#e4002e] text-white hover:bg-[#c00026]" : "bg-[#17191a] text-white hover:bg-[#000]"}`}>
                Open {account.name} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
          <h2 className="text-[16px] font-extrabold">What does not change between accounts</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {SHARED.map((item) => (
              <li key={item} className="flex gap-2.5 text-[12.5px] leading-6 text-[#54585a]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0f9d58]" />{item}</li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 text-[11px] font-extrabold uppercase tracking-[.12em]">
          <Link href="/pricing/" className="text-[#e4002e]">Fees &amp; charges</Link>
          <Link href="/funding/" className="text-[#e4002e]">Payment methods</Link>
          <Link href="/trading-tools/" className="text-[#e4002e]">Trading tools</Link>
        </div>
      </section>
    </PublicPage>
  );
}
