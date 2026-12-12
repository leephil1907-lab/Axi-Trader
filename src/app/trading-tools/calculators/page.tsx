"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

/**
 * Calculators run entirely in the browser from values the visitor enters.
 *
 * They are deliberately arithmetic only: no price, tick value or contract size is
 * invented. The margin and position-size results depend on a tick value, which
 * this deployment does not have until a broker feed supplies contract
 * specifications — so the fields say where that number must come from rather than
 * shipping a table of guessed values.
 */

export default function CalculatorsPage() {
  const [notional, setNotional] = useState("10000");
  const [leverage, setLeverage] = useState("30");
  const [risk, setRisk] = useState("100");
  const [stopDistance, setStopDistance] = useState("50");

  const margin = useMemo(() => {
    const n = Number(notional);
    const l = Number(leverage);
    if (!Number.isFinite(n) || !Number.isFinite(l) || n <= 0 || l <= 0) return null;
    return n / l;
  }, [notional, leverage]);

  const positionSize = useMemo(() => {
    const r = Number(risk);
    const d = Number(stopDistance);
    if (!Number.isFinite(r) || !Number.isFinite(d) || r <= 0 || d <= 0) return null;
    // risk money per unit of price movement
    return r / d;
  }, [risk, stopDistance]);

  const field = "h-11 w-full rounded-[3px] border border-[#d3d1cc] bg-white px-3.5 text-[13px] outline-none focus:border-[#17191a]";
  const label = "mb-1.5 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#54585a]";

  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Trading tools</Kicker>
          <h1 className="mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Calculators.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            Plain arithmetic on values you enter. These are estimates for planning; your platform's own margin requirement is the one that decides whether an order is accepted.
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1320px] gap-5 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8">
        <section id="margin" className="scroll-mt-24 rounded-[5px] border border-[#e5e3df] bg-white p-6">
          <h2 className="text-[20px] font-extrabold tracking-[-.02em]">Margin calculator</h2>
          <p className="mt-1.5 text-[12px] leading-6 text-[#54585a]">Required margin = notional exposure ÷ leverage.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="notional" className={label}>Notional exposure</label>
              <input id="notional" inputMode="decimal" value={notional} onChange={(e) => setNotional(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="leverage" className={label}>Leverage (1 : x)</label>
              <input id="leverage" inputMode="decimal" value={leverage} onChange={(e) => setLeverage(e.target.value)} className={field} />
            </div>
          </div>
          <div className="mt-5 rounded-[3px] bg-[#faf9f7] p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#8a8d8e]">Estimated required margin</p>
            <p className="mt-1 font-mono text-[24px] font-extrabold tabular-nums">
              {margin === null ? "—" : margin.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </section>

        <section id="position-size" className="scroll-mt-24 rounded-[5px] border border-[#e5e3df] bg-white p-6">
          <h2 className="text-[20px] font-extrabold tracking-[-.02em]">Position size calculator</h2>
          <p className="mt-1.5 text-[12px] leading-6 text-[#54585a]">
            Size = risk amount ÷ stop distance, expressed in units of price movement. Converting that to lots needs the instrument's tick value.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="risk" className={label}>Risk amount</label>
              <input id="risk" inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="stop" className={label}>Stop distance (price)</label>
              <input id="stop" inputMode="decimal" value={stopDistance} onChange={(e) => setStopDistance(e.target.value)} className={field} />
            </div>
          </div>
          <div className="mt-5 rounded-[3px] bg-[#faf9f7] p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#8a8d8e]">Size per unit of price movement</p>
            <p className="mt-1 font-mono text-[24px] font-extrabold tabular-nums">
              {positionSize === null ? "—" : positionSize.toLocaleString(undefined, { maximumFractionDigits: 4 })}
            </p>
          </div>
        </section>

        <section className="rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-6 lg:col-span-2">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#b97b12]" />
            <div className="text-[12.5px] leading-6 text-[#8a6d00]">
              <p className="font-extrabold">Lot conversion and pip value are not shown.</p>
              <p className="mt-1">
                Converting a size into lots requires each instrument's contract size and tick value. No contract specification feed is configured for this deployment, so those numbers are not available — and inventing them would produce a position size that is wrong in a way you could not see. Once a broker specification feed is connected they will appear here.
              </p>
            </div>
          </div>
        </section>

        <p className="text-[11px] leading-5 text-[#8a8d8e] lg:col-span-2">
          Session and holiday data lives in <Link href="/trading-tools/holidays/" className="font-bold text-[#e4002e]">trading hours</Link>.
        </p>
      </div>
    </PublicPage>
  );
}
