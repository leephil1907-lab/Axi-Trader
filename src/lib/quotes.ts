"use client";

export type NormalizedQuote = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  updatedAt: string;
};

/**
 * Normalises /api/markets/ into a flat list of quotes, or [] when unavailable.
 * The development preview feed (PREVIEW_PRICE_FEED=1) is accepted here because
 * it is explicitly labelled in the UI ("sample prices") and never counted as a
 * live price.
 */
export async function fetchQuotes(): Promise<NormalizedQuote[]> {
  try {
    const res = await fetch("/api/markets/", { cache: "no-store" });
    if (!res.ok) return [];
    const payload = await res.json();
    if ((payload.live !== true && payload.preview !== true) || !payload.data) return [];
    return Object.entries(payload.data as Record<string, Record<string, unknown>>)
      .map(([symbol, record]) => ({
        symbol,
        name: String(record.name ?? symbol),
        price: Number(record.price),
        change: Number(record.change ?? 0),
        changePercent: Number(record.changePercent ?? 0),
        updatedAt: String(record.updatedAt ?? ""),
      }))
      .filter((quote) => Number.isFinite(quote.price) && quote.price > 0);
  } catch {
    return [];
  }
}

export function formatQuotePrice(price: number): string {
  if (!Number.isFinite(price)) return "—";
  const digits = price < 10 ? 5 : 2;
  return price.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
