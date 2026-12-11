"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Info } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

type Method = {
  id: string;
  name: string;
  type: string;
  minAmount: number | null;
  maxAmount: number | null;
  countries: string | null;
  currencies: string | null;
};

const ACCOUNTS = [
  {
    name: "Standard",
    tagline: "Straightforward pricing, no commission",
    points: ["Spreads built into the price", "No per-trade commission", "Suitable for most retail traders", "Same execution and funding rails"],
  },
  {
    name: "Pro",
    tagline: "Raw spreads plus commission",
    points: ["Raw interbank-style spreads", "Commission charged per lot", "For higher-volume traders", "Identical platform and funding"],
  },
];

export default function PricingPage() {
  const [methods, setMethods] = useState<Method[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/funding/methods/public/", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { methods: [] }))
      .then((data) => setMethods(data.methods || []))
      .catch(() => setMethods([]))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <PublicPage active="Pricing">
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Pricing</Kicker>
          <h1 className="mt-4 max-w-[760px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[48px]">Costs you can see before you trade.</h1>
          <p className="mt-4 max-w-[660px] text-[14px] leading-7 text-[#54585a]">
            This page lists only costs and deposit limits the platform can actually confirm. Where a figure depends on the connected liquidity or broker integration, we say so instead of publishing a marketing number.
          </p>
        </div>
      </section>

      <section id="accounts" className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <Kicker>Account types</Kicker>
        <h2 className="mt-3 text-[28px] font-extrabold tracking-[-.03em] sm:text-[34px]">Two pricing models</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {ACCOUNTS.map((account, index) => (
            <div key={account.name} className={`rounded-[5px] border p-7 ${index === 1 ? "border-[#17191a] bg-[#0b0b0c] text-white" : "border-[#e5e3df] bg-white"}`}>
              <p className={`text-[10px] font-extrabold uppercase tracking-[.18em] ${index === 1 ? "text-[#e4002e]" : "text-[#e4002e]"}`}>{account.name}</p>
              <h3 className="mt-2 text-[22px] font-extrabold tracking-[-.02em]">{account.tagline}</h3>
              <ul className="mt-5 grid gap-2.5">
                {account.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[13px] font-medium">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${index === 1 ? "text-[#e4002e]" : "text-[#0f9d58]"}`} />
                    <span className={index === 1 ? "text-white/75" : "text-[#26282a]"}>{point}</span>
                  </li>
                ))}
              </ul>
              <Link href="/register/" className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-[3px] py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] ${index === 1 ? "bg-[#e4002e] text-white hover:bg-[#c00026]" : "bg-[#17191a] text-white hover:bg-black"}`}>
                Open {account.name} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#54585a]" />
          <p className="text-[12px] leading-6 text-[#54585a]">
            Exact spread and commission figures are set by the broker/liquidity integration for this deployment and are not published here as a fixed claim. Before trading, confirm the live spread shown in the order ticket for the instrument you intend to trade. Financing/swap charges apply to positions held overnight.
          </p>
        </div>
      </section>

      <section className="border-t border-[#e5e3df] bg-[#faf9f7]">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
          <Kicker>Deposit methods</Kicker>
          <h2 className="mt-3 text-[28px] font-extrabold tracking-[-.03em] sm:text-[34px]">Funded methods and their limits</h2>
          <p className="mt-3 max-w-[680px] text-[13px] leading-6 text-[#54585a]">
            These rows come straight from the operator's enabled funding configuration. Availability depends on your country and account currency.
          </p>

          <div className="mt-7 overflow-hidden rounded-[5px] border border-[#e5e3df] bg-white">
            {!loaded && <p className="px-5 py-8 text-[13px] text-[#54585a]">Loading enabled funding methods…</p>}
            {loaded && methods.length === 0 && (
              <p className="px-5 py-8 text-[13px] text-[#54585a]">No funding methods are enabled for this deployment yet. Once the operator enables a method, it appears here with its real limits.</p>
            )}
            {methods.length > 0 && (
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-[#faf9f7] text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5 text-right">Minimum</th>
                    <th className="px-5 py-3.5 text-right">Maximum</th>
                    <th className="px-5 py-3.5">Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {methods.map((method) => (
                    <tr key={method.id} className="border-t border-[#eeeae4]">
                      <td className="px-5 py-4 text-[13px] font-extrabold">{method.name}</td>
                      <td className="px-5 py-4 text-[12px] capitalize text-[#54585a]">{method.type}</td>
                      <td className="px-5 py-4 text-right font-mono text-[12px] tabular-nums">{method.minAmount ?? "—"}</td>
                      <td className="px-5 py-4 text-right font-mono text-[12px] tabular-nums">{method.maxAmount ?? "—"}</td>
                      <td className="px-5 py-4 text-[12px] text-[#54585a]">{(method.countries || "All regions").replace(/\*/g, "All regions")} · {(method.currencies || "USD").replace(/\*/g, "All")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-3 text-[11px] text-[#8a8d8e]">Deposit and withdrawal requests are reviewed before funds are credited or paid out. Provider or banking fees may also apply.</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <Kicker>Other costs</Kicker>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { title: "Overnight financing", body: "Positions held past the daily cut-off may incur a swap charge based on the instrument and direction." },
            { title: "Inactivity", body: "Where an inactivity fee applies, the operator must enable and disclose it; nothing is deducted automatically without it being configured." },
            { title: "Withdrawals", body: "Withdrawal limits come from the enabled method. Any provider fee is shown before you confirm." },
          ].map((item) => (
            <div key={item.title} className="rounded-[5px] border border-[#e5e3df] p-6">
              <h3 className="text-[15px] font-extrabold">{item.title}</h3>
              <p className="mt-2 text-[12px] leading-6 text-[#54585a]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicPage>
  );
}
