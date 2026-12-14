import { INSTRUMENTS } from "@/lib/market-provider";

/**
 * The public market taxonomy.
 *
 * One category per asset class the deployment actually prices, and one slug per
 * instrument. Every market page, the header menu and the sitemap read from here,
 * so a category can never appear in navigation with no page behind it.
 *
 * Slugs follow the reference site's shape (`/trade/cfds/forex/eurusd`) but are
 * generated from the instrument list rather than hand-written, and nothing here
 * claims an instrument the provider does not quote.
 */

export type CategoryId = "forex" | "commodities" | "indices" | "shares" | "crypto" | "energy";

export type Category = {
  id: CategoryId;
  slug: string;
  label: string;
  short: string;
  blurb: string;
  /** How this class is described in the market table. */
  unit: string;
};

export const CATEGORIES: Category[] = [
  {
    id: "forex",
    slug: "forex",
    label: "Forex",
    short: "FX",
    blurb: "The world's most traded market, quoted in pairs. Majors and crosses, with the spread shown before you commit.",
    unit: "pairs",
  },
  {
    id: "commodities",
    slug: "commodities",
    label: "Commodities",
    short: "Metals",
    blurb: "Precious metals as spot exposure. Gold and silver, priced off the futures market that tracks spot.",
    unit: "markets",
  },
  {
    id: "energy",
    slug: "energy",
    label: "Energy",
    short: "Energy",
    blurb: "Crude benchmarks. WTI and Brent, the two contracts most of the world's oil is priced against.",
    unit: "markets",
  },
  {
    id: "indices",
    slug: "indices",
    label: "Indices",
    short: "Indices",
    blurb: "Whole-market exposure in a single position. The major US, European and Asian benchmarks.",
    unit: "markets",
  },
  {
    id: "shares",
    slug: "shares",
    label: "Shares",
    short: "Shares",
    blurb: "Single-name equity CFDs on the largest listed companies, priced from the underlying exchange.",
    unit: "companies",
  },
  {
    id: "crypto",
    slug: "crypto",
    label: "Crypto",
    short: "Crypto",
    blurb: "Digital assets on a 24/7 clock. Spot-referenced pricing with no wallet and no custody.",
    unit: "markets",
  },
];

export type InstrumentInfo = {
  symbol: string;
  name: string;
  category: CategoryId;
  /** URL slug, e.g. `eurusd`, `gold`. */
  slug: string;
  /** Short description of what moves this market, written per family. */
  driver: string;
};

/** Human names the reference site uses for a few of its headline markets. */
const NICKS: Record<string, string> = {
  XAUUSD: "Gold",
  XAGUSD: "Silver",
  USOIL: "WTI Crude",
  UKOIL: "Brent Crude",
  US500: "S&P 500",
  US30: "Dow Jones 30",
  NAS100: "Nasdaq 100",
  GER40: "DAX 40",
  UK100: "FTSE 100",
  JPN225: "Nikkei 225",
};

const DRIVERS: Record<CategoryId, string> = {
  forex: "Interest-rate differentials, central-bank guidance and the daily flow of trade and investment between two economies.",
  commodities: "Real yields, the dollar and physical demand. Metals tend to react to the same macro data as currencies, but with more leverage per dollar of notional.",
  energy: "Inventory data, OPEC+ supply decisions and the growth outlook for the world's largest economies.",
  indices: "Earnings from the heaviest weights, the rate path and the risk appetite of the broader market.",
  shares: "Company earnings, guidance and the sector cycle. Single-name risk is concentrated: one report can move the price far more than the index it sits in.",
  crypto: "Liquidity across venues, regulatory headlines and flows into the largest assets. It trades around the clock, including weekends.",
};

export function slugFor(symbol: string): string {
  const nick = { XAUUSD: "gold", XAGUSD: "silver", USOIL: "wti-crude", UKOIL: "brent-crude" }[symbol];
  return nick ?? symbol.toLowerCase();
}

function categoryOfSymbol(symbol: string): CategoryId {
  if (/^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB)/.test(symbol)) return "crypto";
  if (/^(XAU|XAG)/.test(symbol)) return "commodities";
  if (/OIL$/.test(symbol)) return "energy";
  if (/^(US500|US30|NAS100|GER40|UK100|JPN225)$/.test(symbol)) return "indices";
  if (/^[A-Z]{6}$/.test(symbol)) return "forex";
  return "shares";
}

export const INSTRUMENT_INFO: InstrumentInfo[] = INSTRUMENTS.map((instrument) => {
  const category = categoryOfSymbol(instrument.symbol);
  return {
    symbol: instrument.symbol,
    // The nickname is the market name; the provider's name stays as the subtitle.
    name: NICKS[instrument.symbol] ?? instrument.name,
    category,
    slug: slugFor(instrument.symbol),
    driver: DRIVERS[category],
  };
});

export function categoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function instrumentsIn(category: CategoryId): InstrumentInfo[] {
  return INSTRUMENT_INFO.filter((instrument) => instrument.category === category);
}

export function instrumentBySlug(categorySlug: string, symbolSlug: string): { instrument: InstrumentInfo; category: Category } | undefined {
  const category = categoryBySlug(categorySlug);
  if (!category) return undefined;
  const instrument = INSTRUMENT_INFO.find((item) => item.category === category.id && item.slug === symbolSlug.toLowerCase());
  return instrument ? { instrument, category } : undefined;
}

/** Every market page, for the sitemap and the in-app tour. */
export function marketRoutes(): Array<{ path: string; label: string }> {
  return CATEGORIES.flatMap((category) => [
    { path: `/trade/markets/${category.slug}/`, label: `${category.label} markets` },
    ...instrumentsIn(category.id).map((instrument) => ({
      path: `/trade/markets/${category.slug}/${instrument.slug}/`,
      label: `${instrument.name} (${instrument.symbol})`,
    })),
  ]);
}
