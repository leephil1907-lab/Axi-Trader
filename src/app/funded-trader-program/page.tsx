import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, Trophy } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = {
  title: "Funded trader program",
  description: "A stage-based funded trader programme. Entry requirements, profit split and what this deployment can actually verify.",
};

/**
 * Funded-trader programme.
 *
 * The reference site markets a $1m funded programme. This page describes the
 * programme structure, but does not invent statistics about it: participation
 * counts, average payouts and success rates are the sort of claim that must come
 * from the programme operator's reporting, so they are absent rather than
 * estimated.
 */
const STAGES = [
  { name: "Seed", capital: "Evaluation capital", split: "—", gate: "Open a live account and fund it to the programme minimum." },
  { name: "Stage 1", capital: "Evaluation", split: "—", gate: "Meet the consistency and risk rules for one evaluation period." },
  { name: "Stage 2", capital: "Evaluation", split: "—", gate: "Repeat the rules with the same risk limits." },
  { name: "Pro", capital: "Funded", split: "Agreed profit split", gate: "Both evaluations passed and the agreement signed." },
  { name: "Pro M", capital: "Larger allocation", split: "Agreed profit split", gate: "Sustained performance at Pro with drawdown within limits." },
];

export default function FundedTraderProgramPage() {
  return (
    <PublicPage active="Trade">
      <section className="relative overflow-hidden bg-[#090a0d] text-white">
        <div aria-hidden className="pointer-events-none absolute -right-32 top-1/4 h-[460px] w-[460px] rounded-full bg-[#e4002e]/20 blur-3xl" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <Kicker>Funded trader program</Kicker>
          <h1 className="mt-5 max-w-[880px] text-[38px] font-normal leading-[1.04] tracking-[-.04em] sm:text-[52px]">
            Trade our capital when your edge is proven.
          </h1>
          <p className="mt-6 max-w-[640px] text-[15px] leading-7 text-white/65">
            A stage-based programme for traders who can show consistency and risk discipline over time. You start on
            your own live account; allocations follow a documented evaluation, not a sign-up bonus.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]">
              Open a live account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/legal/#risk" className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium text-white transition hover:border-white/70">
              Read the risk disclosure
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <Kicker>How it works</Kicker>
            <h2 className="mt-4 max-w-[620px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Five stages. One set of rules.
            </h2>
            <ol className="mt-8 divide-y divide-[#eef0f1] border-y border-[#eef0f1]">
              {STAGES.map((stage, index) => (
                <li key={stage.name} className="grid gap-2 py-5 sm:grid-cols-[auto_1fr_auto] sm:items-baseline sm:gap-6">
                  <span className="text-[11px] font-extrabold tabular-nums text-[#e4002e]">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-[15px] font-bold">{stage.name}</p>
                    <p className="mt-1 text-[12.5px] leading-6 text-[#54595e]">{stage.gate}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[12px] font-semibold text-[#131315]">{stage.capital}</p>
                    <p className="text-[11px] text-[#939699]">{stage.split}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[11px] leading-5 text-[#939699]">
              Capital amounts, profit splits and evaluation thresholds are set by the programme operator and are shown
              in your programme agreement before you start — not on a marketing page.
            </p>
          </div>

          <aside className="space-y-4">
            <div className="rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-6">
              <p className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#8a6d00]"><AlertTriangle className="h-4 w-4" /> What this deployment does not claim</p>
              <ul className="mt-3 space-y-2 text-[12px] leading-6 text-[#7a5a00]">
                <li>It publishes no participation counts, payout statistics or success rates.</li>
                <li>It does not present a funded allocation as guaranteed or as a substitute for capital at risk.</li>
                <li>It does not accept an application from an unverified account.</li>
              </ul>
            </div>
            <div className="rounded-[5px] border border-[#eef0f1] p-6">
              <Trophy className="h-5 w-5 text-[#e4002e]" />
              <h3 className="mt-3 text-[15px] font-extrabold">Eligibility</h3>
              <ul className="mt-3 grid gap-2">
                {[
                  "Live account, identity verified",
                  "Resident of a permitted jurisdiction",
                  "Programme agreement signed",
                  "Risk rules accepted in writing",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] leading-6 text-[#242528]">
                    <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0f9d58]" />{item}
                  </li>
                ))}
              </ul>
              <Link href="/contact/" className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#e4002e]">
                Ask about the programme <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </PublicPage>
  );
}
