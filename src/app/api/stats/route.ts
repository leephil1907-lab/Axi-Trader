import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLiveQuotes, INSTRUMENTS } from "@/lib/market-provider";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const dynamic = "force-dynamic";

/**
 * Public, unauthenticated platform facts used by the marketing site.
 *
 * Every value is measured from the running system: instrument counts come from
 * the live market provider, funded-method counts from the database. The site
 * renders these numbers or an honest fallback — never a hard-coded claim.
 */
export async function GET() {
  const startedAt = Date.now();

  const [quotesResult, methodTypes, countries] = await Promise.allSettled([
    getLiveQuotes(),
    prisma.fundingMethod.findMany({ where: { enabled: true }, select: { type: true } }),
    prisma.fundingMethod.findMany({ where: { enabled: true }, select: { countries: true } }),
  ]);

  const quotes = quotesResult.status === "fulfilled" ? quotesResult.value.quotes : [];
  const categories = new Set<string>();
  for (const quote of quotes) {
    const symbol = quote.symbol;
    if (/^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB)/.test(symbol)) categories.add("crypto");
    else if (/^(XAU|XAG)/.test(symbol)) categories.add("metals");
    else if (/OIL$/.test(symbol)) categories.add("energy");
    else if (/^(US500|US30|NAS100|GER40|UK100|JPN225)$/.test(symbol)) categories.add("indices");
    else if (/^[A-Z]{6}$/.test(symbol)) categories.add("forex");
    else categories.add("shares");
  }

  const enabledMethodTypes = methodTypes.status === "fulfilled"
    ? Array.from(new Set(methodTypes.value.map((m: Row) => m.type)))
    : [];

  // The catalogue is a fact about the platform; a live quote is a fact about
  // the provider. Reporting only the second as "instruments" made the site say
  // "0 instruments" whenever the feed was down, which is untrue and looks
  // broken. Both are returned so the caller can tell the difference.
  const catalogueCategories = new Set<string>();
  for (const instrument of INSTRUMENTS) {
    const symbol = instrument.symbol;
    if (/^(BTC|ETH|SOL|XRP|LTC|ADA|DOGE|BNB)/.test(symbol)) catalogueCategories.add("crypto");
    else if (/^(XAU|XAG)/.test(symbol)) catalogueCategories.add("metals");
    else if (/OIL$/.test(symbol)) catalogueCategories.add("energy");
    else if (/^(US500|US30|NAS100|GER40|UK100|JPN225)$/.test(symbol)) catalogueCategories.add("indices");
    else if (/^[A-Z]{6}$/.test(symbol)) catalogueCategories.add("forex");
    else catalogueCategories.add("shares");
  }

  return NextResponse.json({
    markets: {
      // Live means a provider answered. There is no other kind of price.
      live: quotes.length > 0,
      instruments: quotes.length,
      catalogueInstruments: INSTRUMENTS.length,
      catalogueCategories: Array.from(catalogueCategories).sort(),
      categories: Array.from(categories).sort(),
      latestQuoteAt: quotes[0]?.updatedAt ?? null,
    },
    funding: {
      methodTypes: enabledMethodTypes.sort(),
      regions: countries.status === "fulfilled"
        ? Array.from(new Set(countries.value.flatMap((c: Row) => String(c.countries || "").split(",").map((v: string) => v.trim().toUpperCase()).filter(Boolean)))).sort()
        : [],
    },
    responseMs: Date.now() - startedAt,
  });
}
