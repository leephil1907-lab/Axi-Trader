"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LiveQuote = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  updatedAt: string;
};

export type MarketCategory = "forex" | "metals" | "energy" | "indices" | "crypto" | "shares";

export function categoryOf(symbol: string): MarketCategory {
  // Specific families must be matched before the generic six-letter FX test,
  // otherwise BTCUSD/XAUUSD would be reported as forex pairs.
  if (/^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB)/.test(symbol)) return "crypto";
  if (/^(XAU|XAG)/.test(symbol)) return "metals";
  if (/OIL$/.test(symbol)) return "energy";
  if (/^(US500|US30|NAS100|GER40|UK100|JPN225)$/.test(symbol)) return "indices";
  if (/^[A-Z]{6}$/.test(symbol)) return "forex";
  return "shares";
}

export const CATEGORY_LABELS: Record<MarketCategory, string> = {
  forex: "Forex",
  metals: "Commodities",
  energy: "Energy",
  indices: "Indices",
  crypto: "Crypto",
  shares: "Shares",
};

type State = {
  quotes: LiveQuote[];
  live: boolean;
  loading: boolean;
  error: string;
  source: string;
  updatedAt: string;
};

/**
 * Polls /api/markets/. The API fails closed (503) when no upstream provider is
 * reachable. This hook therefore distinguishes "still loading" from "no
 * provider" and never fabricates a price to fill the gap: when there is no
 * upstream, callers get an empty list and a reason to display.
 */
export function useLiveMarkets(pollMs = 15_000) {
  const [state, setState] = useState<State>({ quotes: [], live: false, loading: true, error: "", source: "", updatedAt: "" });
  const timer = useRef<number | null>(null);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/markets/", { cache: "no-store" });
      const payload = await res.json();
      if (!mounted.current) return;
      if (!res.ok || payload.live !== true) {
        // `stale` means the provider answered but its timestamps are old (weekend
        // close, frozen feed). Say so instead of implying nothing is reachable.
        const reason = payload.stale
          ? `Prices have not updated since ${payload.latestQuoteAt ? new Date(payload.latestQuoteAt).toUTCString() : "an unknown time"}.`
          : payload.error || "Live market data is unavailable.";
        setState({ quotes: [], live: false, loading: false, error: reason, source: String(payload.source ?? ""), updatedAt: "" });
        return;
      }
      const data = payload.data as Record<string, Record<string, unknown>>;
      const quotes: LiveQuote[] = Object.entries(data).map(([symbol, record]) => ({
        symbol,
        name: String(record.name ?? symbol),
        price: Number(record.price),
        change: Number(record.change ?? 0),
        changePercent: Number(record.changePercent ?? 0),
        currency: String(record.currency ?? "USD"),
        updatedAt: String(record.updatedAt ?? ""),
      })).filter((quote) => Number.isFinite(quote.price) && quote.price > 0);
      setState({
        quotes,
        live: true,
        loading: false,
        error: quotes.length ? "" : "No instruments were returned by the market provider.",
        source: String(payload.source ?? ""),
        updatedAt: String(payload.latestQuoteAt ?? new Date().toISOString()),
      });
    } catch {
      if (mounted.current) setState((prev) => ({ ...prev, loading: false, live: false, error: "Could not reach the market data service." }));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    timer.current = window.setInterval(() => void load(), pollMs);
    return () => {
      mounted.current = false;
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [load, pollMs]);

  return { ...state, refresh: load };
}
