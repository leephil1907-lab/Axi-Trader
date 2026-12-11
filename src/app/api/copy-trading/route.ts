import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Copy trading provider gateway.
 *
 * Strategy data must come from a connected provider (COPY_TRADING_URL +
 * COPY_TRADING_API_KEY). Without one this endpoint reports that copy trading is
 * unavailable instead of returning invented traders or performance figures.
 */
export async function GET() {
  const url = process.env.COPY_TRADING_URL;
  const apiKey = process.env.COPY_TRADING_API_KEY;

  if (!url || !/^https?:\/\//.test(url)) {
    return NextResponse.json({
      configured: false,
      message: "Set COPY_TRADING_URL and COPY_TRADING_API_KEY to stream real strategy data from a provider.",
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    const res = await fetch(`${url.replace(/\/+$/, "")}/strategies`, {
      headers: { Accept: "application/json", ...(apiKey ? { "x-api-key": apiKey } : {}) },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({ configured: true, strategies: [], message: `The copy trading provider returned HTTP ${res.status}.` }, { status: 502 });
    }

    const payload = await res.json();
    const raw = Array.isArray(payload) ? payload : Array.isArray(payload?.strategies) ? payload.strategies : [];
    const strategies = raw.slice(0, 60).map((item: Record<string, unknown>, index: number) => ({
      id: String(item.id ?? item.strategyId ?? `strategy-${index}`),
      name: String(item.name ?? item.strategyName ?? "Unnamed strategy"),
      returnPercent: Number.isFinite(Number(item.returnPercent ?? item.return)) ? Number(item.returnPercent ?? item.return) : null,
      riskScore: Number.isFinite(Number(item.riskScore ?? item.risk)) ? Number(item.riskScore ?? item.risk) : null,
      followers: Number.isFinite(Number(item.followers ?? item.copiers)) ? Number(item.followers ?? item.copiers) : null,
    }));

    return NextResponse.json({ configured: true, provider: new URL(url).host, strategies });
  } catch {
    return NextResponse.json({ configured: true, strategies: [], message: "Could not reach the copy trading provider." }, { status: 502 });
  }
}
