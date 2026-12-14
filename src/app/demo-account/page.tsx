import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { LiveMarketStrip } from "@/components/market/LiveMarketStrip";

export const metadata = {
  title: "Free demo account",
  description: "Practise with live prices on a demo account before you fund a real one. No order is ever sent to a broker on demo.",
};

export default function DemoAccountPage() {
  return (
    <PublicPage active="Trade">
      <section className="relative overflow-hidden bg-[#090a0d] text-white">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-1/4 h-[420px] w-[420px] rounded-full bg-[#e4002e]/20 blur-3xl" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Kicker>Demo account</Kicker>
          <h1 className="mt-5 max-w-[860px] text-[38px] font-normal leading-[1.04] tracking-[-.04em] sm:text-[52px]">
            Practise with real prices.<br />
            <span className="text-white/45">Place no real orders.</span>
          </h1>
          <p className="mt-6 max-w-[620px] text-[15px] leading-7 text-white/65">
            The demo tour runs the same market feed the live platform uses, so you can watch the tape, try the order
            ticket and see how margin behaves — without putting capital at risk. It is a read-only tour: no order is
            ever submitted to a broker from it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login/?redirect=/trading/%3Fdemo%3D1" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]">
              Open the demo tour <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium text-white transition hover:border-white/70">
              Open a live account
            </Link>
          </div>
        </div>
      </section>

      <LiveMarketStrip limit={8} />

      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Kicker>What the demo is</Kicker>
            <h2 className="mt-4 max-w-[640px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              A tour, not a paper-trading simulator.
            </h2>
            <p className="mt-4 max-w-[620px] text-[14px] leading-7 text-[#54595e]">
              A paper account that manufactures fills would be its own kind of fiction. Instead, the demo shows you the
              workspace exactly as it behaves against live prices, and says plainly when an action would require a
              verified, funded account.
            </p>
            <ul className="mt-7 grid gap-3">
              {[
                { title: "Live prices, labelled", body: "The same provider feed as the trading page, with an explicit demo banner on every screen." },
                { title: "Every gate visible", body: "The order ticket names the gate that would block a real order — verification, session hours, or no execution gateway." },
                { title: "No capital, no custody", body: "Nothing is deposited, nothing is held, and no broker instruction is generated." },
              ].map((item) => (
                <li key={item.title} className="flex gap-3 rounded-[5px] border border-[#eef0f1] p-5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0f9d58]" />
                  <span>
                    <span className="block text-[13.5px] font-bold">{item.title}</span>
                    <span className="mt-1 block text-[12.5px] leading-6 text-[#54595e]">{item.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[5px] bg-[#f9f9f9] p-7">
              <Sparkles className="h-5 w-5 text-[#e4002e]" />
              <h2 className="mt-3 text-[19px] font-extrabold tracking-[-.02em]">From demo to live</h2>
              <ol className="mt-4 space-y-4">
                {[
                  "Explore the markets and the order ticket on the demo tour.",
                  "Open an account — it takes four steps and around five minutes.",
                  "Verify your identity to unlock deposits and withdrawals.",
                  "Fund the account and trade from the same workspace.",
                ].map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="text-[11px] font-extrabold text-[#e4002e]">{String(index + 1).padStart(2, "0")}</span>
                    <span className="text-[12.5px] leading-6 text-[#393b40]">{step}</span>
                  </li>
                ))}
              </ol>
              <Link href="/register/" className="mt-5 flex h-11 items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#b20024]">
                Open account <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-[5px] border border-[#eef0f1] p-5">
              <p className="flex items-center gap-2 text-[12px] font-bold"><ShieldCheck className="h-4 w-4 text-[#e4002e]" /> Risk warning</p>
              <p className="mt-2 text-[11.5px] leading-5 text-[#54595e]">
                A demo cannot replicate slippage, requotes or the emotional weight of real capital. Treat it as
                familiarity with the interface, not as evidence a strategy is profitable.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </PublicPage>
  );
}
