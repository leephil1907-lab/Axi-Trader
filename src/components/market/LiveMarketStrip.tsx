"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { ArrowDownRight, ArrowUpRight, RefreshCw, WifiOff } from "lucide-react";
import AssetIcon from "@/components/AssetIcon";
import { useLiveMarkets } from "@/lib/useLiveMarkets";
import { INSTRUMENT_INFO } from "@/lib/markets-catalogue";

/**
 * The price ticker under the hero.
 *
 * It renders only what /api/markets/ actually returns. When no provider
 * answers, the strip reports that in one line — it does not invent a number to
 * keep the layout looking full. The marquee is a duplicated row translated by
 * CSS, so it costs one compositor layer and stops on hover/focus; with
 * prefers-reduced-motion it becomes a static, scrollable row instead.
 */

function decimalsFor(price: number) {
  if (price >= 1000) return 1;
  if (price >= 10) return 2;
  return price >= 1 ? 4 : 5;
}

export function LiveMarketStrip({ symbols, limit }: { symbols?: string[]; limit?: number }) {
  const { quotes, live, loading, error, updatedAt, refresh } = useLiveMarkets(15_000);

  const wanted = symbols && symbols.length ? symbols : INSTRUMENT_INFO.map((instrument) => instrument.symbol);
  const shown = useMemo(() => {
    const bySymbol = new Map(quotes.map((quote) => [quote.symbol.toUpperCase(), quote]));
    const list = wanted.map((symbol) => bySymbol.get(symbol.toUpperCase())).filter((quote): quote is NonNullable<typeof quote> => Boolean(quote));
    return limit ? list.slice(0, limit) : list;
  }, [quotes, wanted, limit]);

  const strip = shown.length ? [...shown, ...shown] : [];

  return (
    <section aria-label="Live market prices" className="group/strip border-y border-[#eef0f1] bg-white">
      <div className="mx-auto flex max-w-[1320px] items-center gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <p className="flex shrink-0 items-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-[.16em] text-[#939699]">
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "animate-pulse bg-[#0f9d58]" : "bg-[#e4002e]"}`} />
          {live ? "Live" : "Offline"}
        </p>

        {strip.length > 0 ? (
          <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12px,#000_calc(100%-12px),transparent)]">
            <ul className="flex w-max animate-[ticker_48s_linear_infinite] items-center gap-6 group-hover/strip:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:overflow-x-auto">
              {strip.map((quote, index) => {
                const up = quote.changePercent >= 0;
                const digits = decimalsFor(quote.price);
                const category = INSTRUMENT_INFO.find((item) => item.symbol === quote.symbol)?.category ?? "forex";
                return (
                  <li key={`${quote.symbol}-${index}`} aria-hidden={index >= shown.length}>
                    <Link
                      href={`/trade/markets/${category}/${quote.symbol.toLowerCase()}/`}
                      tabIndex={index >= shown.length ? -1 : undefined}
                      className="flex items-center gap-2 whitespace-nowrap rounded-[3px] px-1 py-1 hover:bg-[#f9f9f9]"
                    >
                      <AssetIcon symbol={quote.symbol} size={18} />
                      <span className="font-mono text-[10.5px] font-bold text-[#131315]">{quote.symbol}</span>
                      <span className="text-[11px] font-semibold tabular-nums text-[#393b40]">
                        {quote.price.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}
                      </span>
                      <span className={`flex items-center gap-0.5 text-[9.5px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                        {up ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                        {up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2 text-[11px] text-[#54595e]">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#939699]" />
            {/* The server renders this state too, so it must not claim a
                connection is in progress: on a deployment with no provider it
                would sit there saying "Connecting" forever. While the first
                request is in flight the strip says nothing has arrived yet. */}
            <span className="truncate">
              {loading
                ? "Prices load from the market provider. Nothing is shown until a quote arrives."
                : error || "No market data provider is reachable, so no prices are shown."}
            </span>
            {!loading && (
              <Link href="/markets/" className="shrink-0 font-semibold text-[#e4002e] hover:underline">
                Market status
              </Link>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => void refresh()}
          aria-label="Refresh prices"
          className="shrink-0 rounded-[3px] p-1.5 text-[#939699] transition hover:bg-[#f4f5f6] hover:text-[#131315]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>
      {live && updatedAt && (
        <p className="sr-only">Prices last updated at {new Date(updatedAt).toISOString()}</p>
      )}
    </section>
  );
}
