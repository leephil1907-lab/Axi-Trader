"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, RefreshCw, Search, Star, TrendingDown, TrendingUp } from "lucide-react";
import AssetIcon from "@/components/AssetIcon";
import { Kicker, PublicPage } from "@/components/SiteChrome";
import { apiFetch } from "@/lib/client-auth";
import { CATEGORY_LABELS, categoryOf, useLiveMarkets, type MarketCategory } from "@/lib/useLiveMarkets";

const FILTERS: Array<{ id: "all" | MarketCategory; label: string }> = [
  { id: "all", label: "All markets" },
  { id: "forex", label: "Forex" },
  { id: "indices", label: "Indices" },
  { id: "metals", label: "Commodities" },
  { id: "energy", label: "Energy" },
  { id: "crypto", label: "Crypto" },
  { id: "shares", label: "Shares" },
];

function decimalsFor(price: number) {
  // FX and metals quote in fractions of a cent; indices, shares and crypto do not.
  return price < 10 ? 5 : 2;
}
function fmt(price: number) {
  if (!Number.isFinite(price)) return "—";
  return price.toLocaleString("en-US", { minimumFractionDigits: decimalsFor(price), maximumFractionDigits: decimalsFor(price) });
}

function MarketsInner() {
  // Read ?category= from location.search instead of useSearchParams(): that hook
  // forces the whole page into a Suspense boundary and, in a standalone build,
  // the server sends an empty body for it (no HTML at all before JS loads).
  const initialCategory = useMemo<"all" | MarketCategory>(() => {
    if (typeof window === "undefined") return "all";
    const value = new URLSearchParams(window.location.search).get("category");
    return value && FILTERS.some((f) => f.id === value) ? (value as MarketCategory) : "all";
  }, []);
  const { quotes, live, loading, error, source, updatedAt, refresh, preview } = useLiveMarkets(10_000);
  const priced = live || preview;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | MarketCategory>(initialCategory);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [watchError, setWatchError] = useState("");

  // Keep ?category= authoritative when the reader follows a link that changes it.
  useEffect(() => {
    const apply = () => {
      const value = new URLSearchParams(window.location.search).get("category");
      setFilter(value && FILTERS.some((f) => f.id === value) ? (value as MarketCategory) : "all");
    };
    apply();
    window.addEventListener("popstate", apply);
    return () => window.removeEventListener("popstate", apply);
  }, []);

  useEffect(() => {
    // Watchlist is account-level when signed in; anonymous visitors can still browse.
    apiFetch("/api/watchlist/")
      .then(async (res) => {
        if (!res.ok) { setSignedIn(false); return; }
        const data = await res.json();
        setSignedIn(true);
        setWatchlist(data.symbols || []);
      })
      .catch(() => setSignedIn(false));
  }, []);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return quotes
      .filter((quote) => (filter === "all" ? true : categoryOf(quote.symbol) === filter))
      .filter((quote) => !term || quote.symbol.toLowerCase().includes(term) || quote.name.toLowerCase().includes(term))
      .sort((a, b) => a.symbol.localeCompare(b.symbol));
  }, [quotes, filter, query]);

  async function toggleWatch(symbol: string) {
    if (!signedIn) { setWatchError("Sign in to save instruments to your watchlist."); return; }
    setWatchError("");
    const saved = watchlist.includes(symbol);
    try {
      const res = saved
        ? await apiFetch(`/api/watchlist/?symbol=${encodeURIComponent(symbol)}`, { method: "DELETE" })
        : await apiFetch("/api/watchlist/", { method: "POST", body: JSON.stringify({ symbol }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update your watchlist");
      setWatchlist(data.symbols || []);
    } catch (err) {
      setWatchError(err instanceof Error ? err.message : "Could not update your watchlist");
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<MarketCategory, number>();
    for (const quote of quotes) map.set(categoryOf(quote.symbol), (map.get(categoryOf(quote.symbol)) || 0) + 1);
    return map;
  }, [quotes]);

  return (
    <PublicPage active="Trade">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
          <Kicker>Markets</Kicker>
          <div className="mt-4 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <h1 className="text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[46px]">Markets you can trade here.</h1>
              <p className="mt-3 max-w-[640px] text-[14px] leading-7 text-[#54595e]">
                Prices stream from the connected market data provider. If the provider is unavailable the table says so rather than showing stale or invented numbers.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/pricing/" className="rounded-[3px] border border-[#c4c8cc] px-4 py-3 text-[14px] font-medium hover:border-[#131315]">Spreads & fees</Link>
              <button type="button" onClick={() => void refresh()} aria-label="Refresh prices" className="rounded-[3px] border border-[#c4c8cc] p-3 hover:border-[#131315]">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2">
            {FILTERS.map((item) => {
              const count = item.id === "all" ? quotes.length : grouped.get(item.id) || 0;
              const disabled = item.id !== "all" && count === 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setFilter(item.id)}
                  className={`rounded-[3px] border px-3.5 py-2 text-[11px] font-bold transition ${
                    filter === item.id ? "border-[#e4002e] bg-[#e4002e] text-white" : disabled ? "border-[#eef0f1] text-[#b4b6b6]" : "border-[#c4c8cc] text-[#242528] hover:border-[#131315]"
                  }`}
                >
                  {item.label} {priced && <span className="ml-1 opacity-60">{count}</span>}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search instrument or name"
                className="h-11 w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#e4002e]"
              />
            </div>
            <p className="flex items-center gap-2 text-[11px] text-[#54595e]">
              {live ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0f9d58]" />
                  {source || "Live provider"} · updated {updatedAt ? new Date(updatedAt).toLocaleTimeString() : "—"}
                </>
              ) : preview ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#b97b12]" />
                  Development preview · sample prices (not live market data)
                </>
              ) : loading ? "Connecting to the market data provider…" : "Provider unavailable"}
            </p>
          </div>

          {watchError && <p className="mt-3 text-[12px] font-semibold text-[#e4002e]">{watchError}</p>}
          {!signedIn && (
            <p className="mt-3 text-[12px] text-[#54595e]">
              <Link href="/login/?redirect=/markets/" className="font-bold text-[#e4002e] hover:underline">Sign in</Link> to save instruments to your account watchlist.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[5px] border border-[#eef0f1]">
          <div className="grid grid-cols-[1.6fr_repeat(3,1fr)_44px] gap-2 border-b border-[#eef0f1] bg-[#f9f9f9] px-4 py-3 text-[14px] font-medium text-[#54595e]">
            <span>Instrument</span>
            <span className="text-right">Price</span>
            <span className="text-right">Change</span>
            <span className="text-right">% Change</span>
            <span />
          </div>

          {!live && !preview && !loading && (
            <div className="px-6 py-14 text-center">
              <h2 className="text-[17px] font-extrabold">Live market data is unavailable</h2>
              <p className="mx-auto mt-2 max-w-md text-[13px] text-[#54595e]">{error || "The market data provider did not respond."}</p>
              <button type="button" onClick={() => void refresh()} className="mt-5 rounded-[6px] bg-[#131315] px-5 py-3 text-[14px] font-medium text-white">Try again</button>
            </div>
          )}

          {loading && quotes.length === 0 && <div className="px-6 py-14 text-center text-[13px] text-[#54595e]">Loading instruments…</div>}

          {rows.map((quote) => {
            const up = quote.changePercent >= 0;
            const saved = watchlist.includes(quote.symbol);
            return (
              <div key={quote.symbol} className="grid grid-cols-[1.6fr_repeat(3,1fr)_44px] items-center gap-2 border-b border-[#eef0f1] px-4 py-3.5 last:border-0 hover:bg-[#f9f9f9]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button type="button" onClick={() => void toggleWatch(quote.symbol)} aria-label={`${saved ? "Remove" : "Add"} ${quote.symbol} ${saved ? "from" : "to"} watchlist`} className={saved ? "text-[#e4002e]" : "text-[#c3c5c5] hover:text-[#e4002e]"}>
                    <Star className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
                  </button>
                  <AssetIcon symbol={quote.symbol} size={28} />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold">{quote.symbol}</p>
                    <p className="truncate text-[10px] text-[#939699]">{quote.name} · {CATEGORY_LABELS[categoryOf(quote.symbol)]}</p>
                  </div>
                </div>
                <span className="text-right font-mono text-[13px] font-semibold tabular-nums">{fmt(quote.price)}</span>
                <span className={`text-right font-mono text-[12px] font-semibold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                  {up ? "+" : ""}{quote.change.toFixed(quote.price >= 100 ? 2 : 5)}
                </span>
                <span className={`flex items-center justify-end gap-1 text-right font-mono text-[12px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                  {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                </span>
                <Link href={`/trading/?symbol=${encodeURIComponent(quote.symbol)}`} aria-label={`Trade ${quote.symbol}`} className="grid place-items-center rounded-[3px] p-2 text-[#939699] hover:bg-[#eef0f1] hover:text-[#e4002e]">
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}

          {priced && rows.length === 0 && (
            <div className="px-6 py-14 text-center text-[13px] text-[#54595e]">No instruments match that search in this asset class.</div>
          )}
        </div>

        <p className="mt-4 text-[11px] leading-5 text-[#939699]">
          Prices are indicative quotes from the market data provider and may differ from the executable price of a connected broker. Trading is only available once a broker execution gateway is configured and your identity is verified.
        </p>
      </section>
    </PublicPage>
  );
}

export default function MarketsPage() {
  return <MarketsInner />;
}
