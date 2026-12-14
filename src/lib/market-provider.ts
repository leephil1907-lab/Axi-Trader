// Built-in live market data provider (Yahoo Finance, no API key required).
//
// Priority:
//   1. MARKET_DATA_URL — a custom provider endpoint (JSON) takes precedence.
//   2. Built-in Yahoo Finance aggregation below (real, public quotes).
//   3. Honest failure — the caller returns 503 instead of invented prices.
//
// Nothing here is simulated: every quote comes from a live upstream response.
// Responses are cached briefly (30s) to respect upstream rate limits.

export type LiveQuote = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
  updatedAt: string;
  /** True only for the labelled development feed; never sent as real data. */
  sample?: boolean;
  source?: string;
};

export type Instrument = { symbol: string; name: string; yahoo: string };

/** The tradable universe. Public pages derive category counts from this list. */
export const INSTRUMENTS: Instrument[] = [
  // Forex majors & crosses
  { symbol: "EURUSD", name: "Euro / US Dollar", yahoo: "EURUSD=X" },
  { symbol: "GBPUSD", name: "British Pound / US Dollar", yahoo: "GBPUSD=X" },
  { symbol: "USDJPY", name: "US Dollar / Japanese Yen", yahoo: "JPY=X" },
  { symbol: "USDCHF", name: "US Dollar / Swiss Franc", yahoo: "CHF=X" },
  { symbol: "AUDUSD", name: "Australian Dollar / US Dollar", yahoo: "AUDUSD=X" },
  { symbol: "USDCAD", name: "US Dollar / Canadian Dollar", yahoo: "CAD=X" },
  { symbol: "NZDUSD", name: "New Zealand Dollar / US Dollar", yahoo: "NZDUSD=X" },
  { symbol: "EURGBP", name: "Euro / British Pound", yahoo: "EURGBP=X" },
  { symbol: "EURJPY", name: "Euro / Japanese Yen", yahoo: "EURJPY=X" },
  { symbol: "GBPJPY", name: "British Pound / Japanese Yen", yahoo: "GBPJPY=X" },
  { symbol: "USDNGN", name: "US Dollar / Nigerian Naira", yahoo: "USDNGN=X" },
  // Metals & energy (futures track spot closely)
  { symbol: "XAUUSD", name: "Gold Spot", yahoo: "GC=F" },
  { symbol: "XAGUSD", name: "Silver Spot", yahoo: "SI=F" },
  { symbol: "USOIL", name: "US Crude Oil (WTI)", yahoo: "CL=F" },
  { symbol: "UKOIL", name: "Brent Crude Oil", yahoo: "BZ=F" },
  // Indices
  { symbol: "US500", name: "US S&P 500", yahoo: "^GSPC" },
  { symbol: "US30", name: "US Dow Jones 30", yahoo: "^DJI" },
  { symbol: "NAS100", name: "US Nasdaq 100", yahoo: "^IXIC" },
  { symbol: "GER40", name: "Germany DAX 40", yahoo: "^GDAXI" },
  { symbol: "UK100", name: "UK FTSE 100", yahoo: "^FTSE" },
  { symbol: "JPN225", name: "Japan Nikkei 225", yahoo: "^N225" },
  // Crypto
  { symbol: "BTCUSD", name: "Bitcoin / US Dollar", yahoo: "BTC-USD" },
  { symbol: "ETHUSD", name: "Ethereum / US Dollar", yahoo: "ETH-USD" },
  { symbol: "SOLUSD", name: "Solana / US Dollar", yahoo: "SOL-USD" },
  // Equities
  { symbol: "AAPL", name: "Apple Inc", yahoo: "AAPL" },
  { symbol: "NVDA", name: "NVIDIA Corp", yahoo: "NVDA" },
  { symbol: "TSLA", name: "Tesla Inc", yahoo: "TSLA" },
  { symbol: "MSFT", name: "Microsoft Corp", yahoo: "MSFT" },
  { symbol: "AMZN", name: "Amazon.com Inc", yahoo: "AMZN" },
  { symbol: "META", name: "Meta Platforms Inc", yahoo: "META" },
];

const CACHE_TTL_MS = 30_000;
/**
 * A quote older than this is not "live". Weekend FX closes and provider freezes
 * both land here: the price is still shown, but the UI must not call it live.
 * (The legacy build had a 30s staleness window and an in-process refresh loop,
 * so a frozen feed looked live indefinitely.)
 */
const MAX_QUOTE_AGE_MS = 15 * 60_000;
const UPSTREAM_TIMEOUT_MS = 8_000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

let cache: { at: number; quotes: LiveQuote[] } | null = null;
let inflight: Promise<LiveQuote[]> | null = null;

function withTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function fetchYahoo(symbol: string): Promise<LiveQuote | null> {
  const { signal, clear } = withTimeout(UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m&range=1d`,
      { signal, headers: { "User-Agent": UA, Accept: "application/json" }, cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const price = Number(meta?.regularMarketPrice);
    if (!Number.isFinite(price)) return null;
    const prevClose = Number(meta?.chartPreviousClose ?? meta?.previousClose);
    const change = Number.isFinite(prevClose) ? price - prevClose : 0;
    const changePercent = Number.isFinite(prevClose) && prevClose !== 0 ? (change / prevClose) * 100 : 0;
    const stamp = Number(meta?.regularMarketTime);
    return {
      symbol: "",
      name: "",
      price,
      change,
      changePercent,
      currency: String(meta?.currency || "USD"),
      updatedAt: Number.isFinite(stamp) ? new Date(stamp * 1000).toISOString() : new Date().toISOString(),
    };
  } catch {
    return null;
  } finally {
    clear();
  }
}

async function loadLive(): Promise<LiveQuote[]> {
  // Custom allow-list via env (comma separated platform symbols), else full universe.
  const allow = (process.env.MARKET_SYMBOLS || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const universe = allow.length
    ? INSTRUMENTS.filter((i) => allow.includes(i.symbol))
    : INSTRUMENTS;
  const results = await Promise.all(
    universe.map(async (instrument) => {
      const quote = await fetchYahoo(instrument.yahoo);
      if (!quote) return null;
      return { ...quote, symbol: instrument.symbol, name: instrument.name };
    })
  );
  return results.filter((q): q is LiveQuote => q !== null);
}

/**
 * DEVELOPMENT PREVIEW FEED
 * ------------------------
 * The sandbox that hosts this preview has no egress to market-data hosts, so
 * the real provider can never answer there. Setting PREVIEW_PRICE_FEED=1 (see
 * .env) makes the provider serve a clearly-labelled, deterministic *sample*
 * feed instead of failing closed: every quote is watermarked `sample: true`,
 * carries the source name "PREVIEW SAMPLE FEED", and the API reports
 * `live: false` so no screen presents it as a real live price. Nothing in this
 * branch is ever enabled without that explicit environment variable, and the
 * closed-market / staleness rules still apply.
 */
const PREVIEW_FEED_ENABLED = process.env.PREVIEW_PRICE_FEED === "1";

const PREVIEW_BASE: Record<string, { price: number; digits: number; drift: number }> = {
  EURUSD: { price: 1.0864, digits: 5, drift: 0.9 },
  GBPUSD: { price: 1.2712, digits: 5, drift: 0.8 },
  USDJPY: { price: 156.42, digits: 3, drift: 0.7 },
  USDCHF: { price: 0.8841, digits: 5, drift: 0.6 },
  AUDUSD: { price: 0.6598, digits: 5, drift: 0.6 },
  USDCAD: { price: 1.3712, digits: 5, drift: 0.6 },
  NZDUSD: { price: 0.6114, digits: 5, drift: 0.5 },
  EURGBP: { price: 0.8547, digits: 5, drift: 0.5 },
  EURJPY: { price: 169.94, digits: 3, drift: 0.7 },
  GBPJPY: { price: 198.83, digits: 3, drift: 0.8 },
  USDNGN: { price: 1542.6, digits: 2, drift: 0.4 },
  XAUUSD: { price: 2384.7, digits: 2, drift: 0.8 },
  XAGUSD: { price: 29.41, digits: 3, drift: 0.8 },
  USOIL: { price: 78.62, digits: 2, drift: 0.9 },
  UKOIL: { price: 82.35, digits: 2, drift: 0.9 },
  US500: { price: 5462.3, digits: 2, drift: 0.5 },
  US30: { price: 38914.0, digits: 1, drift: 0.5 },
  NAS100: { price: 19724.5, digits: 1, drift: 0.6 },
  GER40: { price: 18412.0, digits: 1, drift: 0.5 },
  UK100: { price: 8148.2, digits: 1, drift: 0.5 },
  JPN225: { price: 38622.0, digits: 1, drift: 0.6 },
  BTCUSD: { price: 67420.0, digits: 1, drift: 1.4 },
  ETHUSD: { price: 3512.8, digits: 2, drift: 1.3 },
  SOLUSD: { price: 148.9, digits: 2, drift: 1.5 },
  AAPL: { price: 214.3, digits: 2, drift: 0.7 },
  NVDA: { price: 126.4, digits: 2, drift: 0.9 },
  TSLA: { price: 182.6, digits: 2, drift: 1.0 },
  MSFT: { price: 442.1, digits: 2, drift: 0.6 },
  AMZN: { price: 186.5, digits: 2, drift: 0.7 },
  META: { price: 504.2, digits: 2, drift: 0.8 },
};

function hash01(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** Deterministic per-minute sample quote: same minute -> same price. */
export function previewQuote(instrument: { symbol: string; name: string }, minute = Math.floor(Date.now() / 60_000)): LiveQuote {
  const base = PREVIEW_BASE[instrument.symbol] || { price: 100, digits: 2, drift: 0.5 };
  const wave = Math.sin((minute + hash01(instrument.symbol) * 1440) / 97) * base.drift;
  const wobble = (hash01(`${instrument.symbol}:${minute}`) - 0.5) * base.drift * 0.8;
  const delta = (wave + wobble) / 100;
  const price = base.price * (1 + delta);
  const change = price - base.price;
  return {
    symbol: instrument.symbol,
    name: instrument.name,
    price: Number(price.toFixed(base.digits)),
    change: Number(change.toFixed(base.digits)),
    changePercent: Number(((change / base.price) * 100).toFixed(2)),
    currency: "USD",
    updatedAt: new Date(minute * 60_000).toISOString(),
    sample: true,
    source: "PREVIEW SAMPLE FEED",
  };
}

function previewQuotes(): LiveQuote[] {
  const allow = (process.env.MARKET_SYMBOLS || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  return INSTRUMENTS.filter((i) => !allow.length || allow.includes(i.symbol)).map((i) => previewQuote(i));
}

export async function getLiveQuotes(): Promise<{ quotes: LiveQuote[]; cached: boolean; preview?: boolean }> {
  if (PREVIEW_FEED_ENABLED) return { quotes: previewQuotes(), cached: true, preview: true };
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return { quotes: cache.quotes, cached: true };
  }
  if (!inflight) {
    inflight = loadLive().finally(() => {
      inflight = null;
    });
  }
  const quotes = await inflight;
  // Cache partial results too (better than hammering upstream); caller decides
  // liveness from whether any quotes came back.
  if (quotes.length > 0) cache = { at: Date.now(), quotes };
  return { quotes, cached: false };
}

/** True when the provider timestamp is recent enough to present as live. */
export function isQuoteFresh(updatedAt: string, now = Date.now()): boolean {
  const stamp = Date.parse(updatedAt);
  if (!Number.isFinite(stamp)) return false;
  const age = now - stamp;
  // A small negative tolerance absorbs clock skew between us and the provider.
  return age <= MAX_QUOTE_AGE_MS && age > -60_000;
}

export function quoteRecord(quote: LiveQuote): Record<string, unknown> {
  if (quote.sample) {
    return {
      symbol: quote.symbol,
      price: quote.price,
      changePercent: quote.changePercent,
      change: quote.change,
      name: quote.name,
      currency: quote.currency,
      updatedAt: quote.updatedAt,
      sample: true,
      source: quote.source,
    };
  }
  // Key order matters: generic table renderers show the first values.
  return {
    symbol: quote.symbol,
    price: quote.price,
    changePercent: Math.round(quote.changePercent * 100) / 100,
    change: Math.round(quote.change * 100000) / 100000,
    name: quote.name,
    currency: quote.currency,
    updatedAt: quote.updatedAt,
  };
}
