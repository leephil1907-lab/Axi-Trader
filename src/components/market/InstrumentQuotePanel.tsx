"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import { useLiveMarkets } from "@/lib/useLiveMarkets";

/**
 * The quote card on an instrument page.
 *
 * It reads the same /api/markets/ feed the order ticket uses. Three states are
 * distinguished and labelled: live, preview sample feed, and no data. A missing
 * quote is stated as missing — never filled with a plausible-looking number.
 */
function decimalsFor(price: number) {
  return price < 10 ? 5 : 2;
}

export function InstrumentQuotePanel({ symbol, name }: { symbol: string; name: string }) {
  const { quotes, live, preview, loading, error, updatedAt, refresh } = useLiveMarkets(10_000);
  const quote = quotes.find((item) => item.symbol.toUpperCase() === symbol.toUpperCase());
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!quote) return;
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 400);
    return () => clearTimeout(timer);
  }, [quote?.price]); // eslint-disable-line react-hooks/exhaustive-deps

  const up = (quote?.changePercent ?? 0) >= 0;
  const fmt = (value: number) => value.toLocaleString("en-US", { minimumFractionDigits: decimalsFor(value), maximumFractionDigits: decimalsFor(value) });

  return (
    <div className="rounded-[5px] border border-[#eef0f1] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef0f1] px-5 py-3">
        <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#54595e]">
          {live ? "Live price" : preview ? "Preview sample feed" : loading ? "Loading price" : "Price unavailable"}
        </p>
        <div className="flex items-center gap-3">
          {updatedAt && <span className="text-[10.5px] text-[#939699]">updated {new Date(updatedAt).toLocaleTimeString()}</span>}
          <button type="button" onClick={() => void refresh()} className="text-[10.5px] font-bold text-[#e4002e] hover:underline">Refresh</button>
        </div>
      </div>

      <div className="px-5 py-6">
        {quote ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.14em] text-[#939699]">{name}</p>
                <p className={`mt-1 text-[40px] font-extrabold leading-none tracking-[-.03em] tabular-nums transition-colors ${flash ? "text-[#e4002e]" : "text-[#131315]"}`}>
                  {fmt(quote.price)}
                </p>
              </div>
              <div className="text-right">
                <p className={`flex items-center justify-end gap-1 text-[15px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                  {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  {up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                </p>
                <p className="mt-0.5 text-[11.5px] tabular-nums text-[#939699]">{up ? "+" : ""}{quote.change.toFixed(decimalsFor(Math.abs(quote.change) || 1))} today</p>
                <p className="mt-1 text-[10px] uppercase tracking-wider text-[#b4b6b6]">{quote.currency}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Link href={`/register/?symbol=${symbol}`} className="flex h-11 items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[11.5px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#b20024]">
                Open account <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/login/?redirect=/trading/%3Fdemo%3D1" className="flex h-11 items-center justify-center rounded-[3px] border border-[#c4c8cc] text-[11.5px] font-extrabold uppercase tracking-[.12em] text-[#131315] hover:border-[#131315]">
                Try demo
              </Link>
            </div>
            {preview && (
              <p className="mt-3 rounded-[3px] border border-[#f0dfb5] bg-[#fff9ed] px-3 py-2 text-[10.5px] leading-5 text-[#8a6d00]">
                This deployment is serving the labelled development sample feed, so these prices are generated rather
                than live. They are never presented as live quotes.
              </p>
            )}
          </>
        ) : (
          <div>
            <p className="text-[15px] font-bold">{error ? "The price feed is unavailable." : "No quote for this instrument yet."}</p>
            <p className="mt-2 max-w-[520px] text-[12.5px] leading-6 text-[#54595e]">
              {error
                ? `${error} The platform fails closed rather than showing a price it cannot source.`
                : "The provider has not returned a price for this symbol. The order ticket will not accept an order for it until it does."}
            </p>
            <div className="mt-5 h-24 animate-pulse rounded-[3px] bg-[#f4f5f6]" />
          </div>
        )}
      </div>
    </div>
  );
}
