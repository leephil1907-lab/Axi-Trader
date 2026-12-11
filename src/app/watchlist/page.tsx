"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, RefreshCw, Search, Star, TrendingDown, TrendingUp } from "lucide-react";
import { AxiAppShell } from "@/components/AxiAppShell";
import { apiFetch } from "@/lib/client-auth";
import { fetchQuotes, formatQuotePrice, type NormalizedQuote } from "@/lib/quotes";

export default function WatchlistPage() {
  const [symbols, setSymbols] = useState<string[]>([]);
  const [quotes, setQuotes] = useState<NormalizedQuote[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadQuotes = useCallback(async () => {
    setQuotes(await fetchQuotes());
  }, []);

  const loadSaved = useCallback(async () => {
    try {
      const res = await apiFetch("/api/watchlist/");
      if (res.status === 401) { window.location.assign("/login/?redirect=/watchlist/"); return; }
      const data = await res.json();
      setSymbols(data.symbols || []);
    } catch {
      setError("Could not load your watchlist.");
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadSaved(), loadQuotes()]).finally(() => setLoading(false));
    const timer = window.setInterval(() => void loadQuotes(), 10_000);
    return () => window.clearInterval(timer);
  }, [loadSaved, loadQuotes]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return quotes
      .filter((quote) => symbols.includes(quote.symbol))
      .filter((quote) => !term || quote.symbol.toLowerCase().includes(term) || quote.name.toLowerCase().includes(term))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));
  }, [quotes, symbols, query]);

  const missing = symbols.filter((symbol) => !quotes.some((quote) => quote.symbol === symbol));

  async function remove(symbol: string) {
    setSymbols((prev) => prev.filter((item) => item !== symbol));
    await apiFetch(`/api/watchlist/?symbol=${encodeURIComponent(symbol)}`, { method: "DELETE" }).catch(() => undefined);
    void loadSaved();
  }

  return (
    <AxiAppShell active="Watchlist">
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">Watchlist</p>
            <h1 className="mt-2 text-[32px] font-extrabold tracking-[-.04em]">Markets you follow</h1>
            <p className="mt-2 text-[13px] text-[#54585a]">Saved to your account, so it follows you across devices.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-[260px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a8d8e]" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search watchlist" className="h-11 w-full rounded-[3px] border border-[#d8d5cf] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#e4002e]" />
            </div>
            <button type="button" onClick={() => void loadQuotes()} aria-label="Refresh prices" className="rounded-[3px] border border-[#d8d5cf] p-3 hover:border-[#17191a]"><RefreshCw className="h-4 w-4" /></button>
          </div>
        </div>

        {error && <p className="mt-4 text-[12px] font-semibold text-[#d31c2b]">{error}</p>}

        <div className="mt-7 overflow-hidden rounded-[3px] border border-[#e5e3df] bg-white">
          <div className="grid grid-cols-[1.6fr_repeat(3,1fr)_44px] gap-2 border-b border-[#e5e3df] bg-[#faf9f7] px-4 py-3 text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
            <span>Instrument</span><span className="text-right">Price</span><span className="text-right">Change</span><span className="text-right">% Change</span><span />
          </div>

          {loading ? (
            <p className="px-5 py-12 text-center text-[13px] text-[#54585a]">Loading your watchlist…</p>
          ) : rows.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Star className="mx-auto h-8 w-8 text-[#c3c5c5]" />
              <h2 className="mt-4 text-[16px] font-extrabold">{symbols.length === 0 ? "Your watchlist is empty" : "No matches"}</h2>
              <p className="mx-auto mt-2 max-w-sm text-[12px] leading-5 text-[#54585a]">
                {symbols.length === 0 ? "Add instruments from the Markets page — they are stored against your account." : "No saved instrument matches that search."}
              </p>
              <Link href="/markets/" className="mt-5 inline-flex items-center gap-2 rounded-[3px] bg-[#17191a] px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white">Explore markets <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
          ) : (
            rows.map((quote) => {
              const up = quote.changePercent >= 0;
              return (
                <div key={quote.symbol} className="grid grid-cols-[1.6fr_repeat(3,1fr)_44px] items-center gap-2 border-b border-[#eeeae4] px-4 py-3.5 last:border-0 hover:bg-[#faf9f7]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button type="button" onClick={() => void remove(quote.symbol)} aria-label={`Remove ${quote.symbol} from watchlist`} className="text-[#e4002e]"><Star className="h-4 w-4 fill-current" /></button>
                    <div className="min-w-0"><p className="truncate text-[13px] font-extrabold">{quote.symbol}</p><p className="truncate text-[10px] text-[#8a8d8e]">{quote.name}</p></div>
                  </div>
                  <span className="text-right font-mono text-[13px] font-semibold tabular-nums">{formatQuotePrice(quote.price)}</span>
                  <span className={`text-right font-mono text-[12px] tabular-nums ${up ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>{up ? "+" : ""}{quote.change.toFixed(quote.price < 10 ? 5 : 2)}</span>
                  <span className={`flex items-center justify-end gap-1 font-mono text-[12px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>
                    {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                  </span>
                  <Link href={`/trading/?symbol=${encodeURIComponent(quote.symbol)}`} aria-label={`Trade ${quote.symbol}`} className="grid place-items-center rounded-[3px] p-2 text-[#8a8d8e] hover:bg-[#f0ede7] hover:text-[#e4002e]"><ArrowRight className="h-4 w-4" /></Link>
                </div>
              );
            })
          )}
        </div>

        {missing.length > 0 && (
          <p className="mt-3 text-[11px] text-[#8a8d8e]">
            {missing.length} saved instrument{missing.length === 1 ? " is" : "s are"} not currently priced by the provider: {missing.join(", ")}.
          </p>
        )}
      </div>
    </AxiAppShell>
  );
}
