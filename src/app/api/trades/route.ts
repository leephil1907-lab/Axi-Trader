import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getAccountUser } from "@/lib/session-user";
import { executionConfigured, submitOrder } from "@/lib/broker";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { marketStatus } from "@/lib/market-sessions";

export const dynamic = "force-dynamic";

const SYMBOL_PATTERN = /^[A-Z0-9._-]{2,20}$/;

export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const trades = await prisma.trade.findMany({
    where: { userId: account.id },
    orderBy: { openedAt: "desc" },
    take: 200,
  });
  // Market status for the instruments currently priced, so the ticket can warn
  // before an order is attempted rather than after it is rejected.
  const openMarkets: Record<string, ReturnType<typeof marketStatus>> = {};
  for (const symbol of ["EURUSD", "XAUUSD", "US500", "BTCUSD", "AAPL", "USOIL"]) {
    openMarkets[symbol] = marketStatus(symbol);
  }

  return NextResponse.json({
    trades,
    executionEnabled: executionConfigured(),
    kycStatus: account.kycStatus,
    marketStatus: openMarkets,
  });
}

/**
 * Places a market order.
 *
 * Gates, in order: active account → verified identity → valid instrument →
 * instrument market actually open → configured broker gateway → broker
 * confirmation. A position row is written
 * only from the broker's confirmed fill, so the app can never show a trade that
 * did not happen.
 */
export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await rateLimit("trade-order", account.id, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many order attempts. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
    );
  }

  if (account.kycStatus !== "verified") {
    return NextResponse.json(
      {
        error: "Identity verification is required before live trading.",
        code: "KYC_REQUIRED",
        kycStatus: account.kycStatus,
      },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const symbol = String(body.symbol || "").trim().toUpperCase();
  const side = String(body.side || "").toLowerCase();
  const volume = Number(body.volume);
  const stopLoss = body.stopLoss == null || body.stopLoss === "" ? null : Number(body.stopLoss);
  const takeProfit = body.takeProfit == null || body.takeProfit === "" ? null : Number(body.takeProfit);

  if (!SYMBOL_PATTERN.test(symbol)) return NextResponse.json({ error: "Select a valid instrument" }, { status: 400 });
  if (side !== "buy" && side !== "sell") return NextResponse.json({ error: "Side must be buy or sell" }, { status: 400 });
  if (!Number.isFinite(volume) || volume <= 0 || volume > 1_000) {
    return NextResponse.json({ error: "Enter a trade size between 0 and 1000" }, { status: 400 });
  }
  for (const [label, value] of [["Stop loss", stopLoss], ["Take profit", takeProfit]] as const) {
    if (value !== null && (!Number.isFinite(value) || value <= 0)) {
      return NextResponse.json({ error: `${label} must be a positive price` }, { status: 400 });
    }
  }

  // A market that is closed cannot produce a fill. Rejecting here keeps the
  // order from being queued against a frozen price and surfaces the reason and
  // the next opening time to the client.
  const status = marketStatus(symbol);
  if (!status.open) {
    return NextResponse.json(
      {
        error: `${symbol} market is closed. ${status.reason} No order was placed.`,
        code: "MARKET_CLOSED",
        marketOpen: false,
        opensAt: status.opensAt,
        schedule: status.label,
        reason: status.reason,
      },
      { status: 409 },
    );
  }

  if (!executionConfigured()) {
    return NextResponse.json(
      {
        error: "Trading execution is not enabled for this deployment. No order was placed and no position was created.",
        code: "EXECUTION_GATEWAY_NOT_CONFIGURED",
        executionEnabled: false,
      },
      { status: 503 },
    );
  }

  const clientOrderId = randomUUID();
  const outcome = await submitOrder({
    accountLogin: account.id,
    symbol,
    side,
    volume,
    stopLoss,
    takeProfit,
    clientOrderId,
  });

  if (!outcome.ok) {
    await writeAuditLog({
      actorUserId: account.id,
      action: "trade.order.failed",
      resource: "trade",
      resourceId: clientOrderId,
      outcome: "failure",
      ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
      userAgent: req.headers.get("user-agent"),
      requestId: req.headers.get("x-request-id"),
      metadata: { symbol, side, volume, code: outcome.code, message: outcome.message },
    });
    return NextResponse.json(
      { error: outcome.message, code: outcome.code, retryable: outcome.retryable, executionEnabled: true },
      { status: outcome.code === "BROKER_REJECTED" ? 422 : 502 },
    );
  }

  const trade = await prisma.trade.create({
    data: {
      userId: account.id,
      symbol,
      type: side === "buy" ? "buy" : "sell",
      volume: outcome.fill.filledVolume,
      openPrice: outcome.fill.filledPrice,
      currentPrice: outcome.fill.filledPrice,
      profit: 0,
      stopLoss,
      takeProfit,
      openedAt: new Date(outcome.fill.executedAt),
    },
  });

  await writeAuditLog({
    actorUserId: account.id,
    action: "trade.order.filled",
    resource: "trade",
    resourceId: trade.id,
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
    userAgent: req.headers.get("user-agent"),
    requestId: req.headers.get("x-request-id"),
    metadata: { brokerOrderId: outcome.fill.orderId, symbol, side, volume: outcome.fill.filledVolume, filledPrice: outcome.fill.filledPrice },
  });

  return NextResponse.json({ trade, brokerOrderId: outcome.fill.orderId }, { status: 201 });
}
