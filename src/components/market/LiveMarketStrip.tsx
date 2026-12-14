"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import AssetIcon from "@/components/AssetIcon";
import { useLiveMarkets } from "@/lib/useLiveMarkets";
import { INSTRUMENT_INFO } from "@/lib/markets-catalogue";

/**
 * The price ticker under the hero on the reference site.
 *
 * It renders whatever /api/markets/ returns, in the order the catalogue lists.
 * When the feed is down the strip says so and shows nothing — it never puts a
 * number on screen that the platform is not actually serving.
 */
function decimalsFor(price: number) {
  return price < 10 ? 5 : 2;
}

export function LiveMarketStrip({ symbols, limit = 8 }: { symbols?: string[]; limit?: number }) {
  const { quotes, live, preview, loading, error, updatedAt, refresh } = useLiveMarkets(15_000);
  const bySymbol = useMemo(() => new Map(quotes.map((quote) => [quote.symbol.toUpperCase(), quote])), [quotes]);
  const wanted = symbols && symbols.length ? symbols : INSTRUMENT_INFO.map((instrument) => instrument.symbol);
  const shown = wanted.map((symbol) => bySymbol.get(symbol.toUpperCase()) ?? null).filter(Boolean).slice(0, limit);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!updatedAt) return;
    setTick((value) => value + 1);
  }, [updatedAt]);

  return (
    <section aria-label="Live market prices" className="border-y border-[#eef0f1] bg-white">
      <div className="mx-auto max-w-[1320px] px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">
            {live ? "Live prices" : preview ? "Preview sample feed" : loading ? "Loading prices" : "Price feed unavailable"}
            {updatedAt && <span className="ml-2 font-medium normal-case tracking-normal text-[#b4b6b6]">· updated {new Date(updatedAt).toLocaleTimeString()}</span>}
          </p>
          <button type="button" onClick={() => void refresh()} aria-label="Refresh prices" className="rounded-[3px] p-1.5 text-[#939699] hover:bg-[#f4f5f6]">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {error && !shown.length && (
          <p className="mt-2 text-[12px] leading-5 text-[#54595e]">{error}</p>
        )}

        {!error && (
          <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4 lg:grid-cols-8">
            {shown.map((quote) => {
              const up = (quote?.changePercent ?? 0) >= 0;
              return (
                <Link
                  key={quote!.symbol}
                  href={`/trade/markets/${INSTRUMENT_INFO.find((item) => item.symbol === quote!.symbol)?.category ?? "forex"}/`}
                  className="flex items-center gap-2 rounded-[3px] px-1 py-1.5 hover:bg-[#f9f9f9]"
                >
                  <AssetIcon symbol={quote!.symbol} size={20} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[10.5px] font-bold text-[#131315]">{quote!.symbol}</span>
                    <span className="block truncate text-[11px] font-semibold tabular-nums text-[#393b40]">
                      {quote!.price.toLocaleString("en-US", { minimumFractionDigits: decimalsFor(quote!.price), maximumFractionDigits: decimalsFor(quote!.price) })}
                    </span>
                  </span>
                  <span className={`flex items-center gap-0.5 text-[9.5px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                    {up ? "+" : ""}{quote!.changePercent.toFixed(2)}%
                    <ArrowUpRight className={`h-2.5 w-2.5 ${up ? "" : "rotate-90"}`} />
                  </span>
                </Link>
              );
            })}
          </div>
        )}

        {!shown.length && !error && loading && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="h-9 animate-pulse rounded-[3px] bg-[#f4f5f6]" />
            ))}
          </div>
        )}
      </div>
      {preview && shown.length > 0 && (
        <p className="border-t border-[#f0dfb5] bg-[#fff9ed] px-4 py-1.5 text-center text-[10px] font-semibold text-[#8a6d00]">
          Sample feed — these prices are generated for preview and are not live market data.
        </p>
      )}
    </section>
  );
}
