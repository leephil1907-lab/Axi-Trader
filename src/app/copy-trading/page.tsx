"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BadgePercent, ShieldCheck, SlidersHorizontal, Users, Wallet } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

type ProviderState = {
  configured: boolean;
  provider?: string;
  strategies?: Array<{ id: string; name: string; returnPercent?: number | null; riskScore?: number | null; followers?: number | null }>;
  message?: string;
};

export default function CopyTradingPage() {
  const [state, setState] = useState<ProviderState | null>(null);

  useEffect(() => {
    fetch("/api/copy-trading/", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        setState({ configured: Boolean(data.configured), provider: data.provider, strategies: data.strategies, message: data.message });
      })
      .catch(() => setState({ configured: false, message: "The copy trading provider could not be reached." }));
  }, []);

  const strategies = state?.strategies ?? [];

  return (
    <PublicPage active="Copy trading">
      <section className="relative overflow-hidden bg-[#0b0b0c] text-white">
        <div className="absolute -right-32 top-0 h-[480px] w-[480px] rounded-full bg-[#e4002e]/20 blur-[110px]" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <Kicker>Copy trading</Kicker>
          <h1 className="mt-5 max-w-[760px] text-[38px] font-extrabold leading-[1.03] tracking-[-.04em] sm:text-[54px]">
            Automate. Imitate.<br /><span className="text-[#e4002e]">Copy trade.</span>
          </h1>
          <p className="mt-6 max-w-[600px] text-[15px] leading-7 text-white/60">
            Copy trading lets your account mirror the positions of a strategy provider. This page shows only strategies that the connected provider actually reports — we do not publish invented traders, win rates or returns.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026]">Open account <ArrowRight className="h-3.5 w-3.5" /></Link>
            <a href="#how" className="rounded-[3px] border border-white/25 px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:border-white/60">How it works</a>
          </div>
          <p className="mt-6 text-[10px] text-white/35">Past performance is not indicative of future results. Copying a strategy can lose money.</p>
        </div>
      </section>

      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Kicker>Strategies</Kicker>
              <h2 className="mt-3 text-[26px] font-extrabold tracking-[-.03em] sm:text-[32px]">Provider-reported strategies</h2>
            </div>
            <p className="text-[11px] text-[#8a8d8e]">{state ? (state.configured ? `Source: ${state.provider || "connected provider"}` : "No provider connected") : "Checking provider…"}</p>
          </div>

          {!state && <p className="mt-8 text-[13px] text-[#54585a]">Checking for a connected copy trading provider…</p>}

          {state && !state.configured && (
            <div className="mt-6 rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-6">
              <p className="text-[13px] font-extrabold text-[#17191a]">Copy trading is not connected in this deployment</p>
              <p className="mt-2 max-w-[720px] text-[12px] leading-6 text-[#54585a]">
                {state.message || "Set COPY_TRADING_URL and COPY_TRADING_API_KEY to stream real strategy data from a provider."} Until then this page will not display sample traders, sample returns or sample follower counts — those numbers would be fabricated.
              </p>
              <Link href="/contact/" className="mt-4 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Talk to us about copy trading <ArrowRight className="h-3 w-3" /></Link>
            </div>
          )}

          {state?.configured && strategies.length === 0 && (
            <p className="mt-6 text-[13px] text-[#54585a]">The provider is connected but is not currently reporting any strategies.</p>
          )}

          {strategies.length > 0 && (
            <div className="mt-6 overflow-x-auto rounded-[5px] border border-[#e5e3df]">
              <table className="w-full min-w-[720px] text-left">
                <thead>
                  <tr className="bg-[#faf9f7] text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
                    <th className="px-5 py-3.5">Strategy</th>
                    <th className="px-5 py-3.5 text-right">Return (provider)</th>
                    <th className="px-5 py-3.5 text-right">Risk score</th>
                    <th className="px-5 py-3.5 text-right">Followers</th>
                    <th className="px-5 py-3.5" />
                  </tr>
                </thead>
                <tbody>
                  {strategies.map((strategy) => (
                    <tr key={strategy.id} className="border-t border-[#eeeae4]">
                      <td className="px-5 py-4 text-[13px] font-extrabold">{strategy.name}</td>
                      <td className={`px-5 py-4 text-right font-mono text-[13px] font-semibold tabular-nums ${(strategy.returnPercent ?? 0) >= 0 ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>
                        {strategy.returnPercent == null ? "—" : `${strategy.returnPercent > 0 ? "+" : ""}${strategy.returnPercent.toFixed(2)}%`}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-[13px] tabular-nums">{strategy.riskScore ?? "—"}</td>
                      <td className="px-5 py-4 text-right font-mono text-[13px] tabular-nums">{strategy.followers ?? "—"}</td>
                      <td className="px-5 py-4 text-right"><Link href="/register/" className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Copy</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <Kicker>How it works</Kicker>
        <h2 className="mt-4 max-w-[560px] text-[32px] font-extrabold leading-[1.06] tracking-[-.035em] sm:text-[42px]">You keep control of the risk.</h2>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {[
            { icon: Users, title: "Choose a provider", body: "Review strategies the connected provider reports, including its own risk scoring." },
            { icon: SlidersHorizontal, title: "Set your exposure", body: "Decide how much of your equity a copied strategy may use, and stop copying at any time." },
            { icon: ShieldCheck, title: "Your funds stay yours", body: "Copying does not move your money to a manager — positions are placed on your own account." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Icon className="h-5 w-5" /></span>
              <h3 className="mt-4 text-[17px] font-extrabold tracking-[-.02em]">{title}</h3>
              <p className="mt-2 text-[13px] leading-6 text-[#54585a]">{body}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[5px] bg-[#0b0b0c] p-6 text-white">
            <BadgePercent className="h-5 w-5 text-[#e4002e]" />
            <h3 className="mt-3 text-[16px] font-extrabold">Costs are disclosed, not hidden</h3>
            <p className="mt-2 text-[12px] leading-6 text-white/55">Where a provider charges a performance or subscription fee, it appears before you subscribe. See <Link href="/pricing/" className="text-[#e4002e] underline">pricing</Link>.</p>
          </div>
          <div className="rounded-[5px] border border-[#e5e3df] p-6">
            <Wallet className="h-5 w-5 text-[#e4002e]" />
            <h3 className="mt-3 text-[16px] font-extrabold">Funded and verified first</h3>
            <p className="mt-2 text-[12px] leading-6 text-[#54585a]">You need a funded account and a verified identity before copy trading can place any position.</p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
