import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountUser } from "@/lib/session-user";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const dynamic = "force-dynamic";

const SYMBOL_PATTERN = /^[A-Z0-9._-]{2,20}$/;
const MAX_ITEMS = 100;

/** Account-level watchlist so it follows the user across devices. */
export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const items = await prisma.watchlistItem.findMany({
    where: { userId: account.id },
    orderBy: { createdAt: "asc" },
    select: { symbol: true, createdAt: true },
  });
  return NextResponse.json({ symbols: items.map((item: Row) => item.symbol), stored: "database" });
}

export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const symbol = String(body?.symbol || "").trim().toUpperCase();
  if (!SYMBOL_PATTERN.test(symbol)) return NextResponse.json({ error: "Invalid instrument symbol" }, { status: 400 });

  const count = await prisma.watchlistItem.count({ where: { userId: account.id } });
  if (count >= MAX_ITEMS) {
    return NextResponse.json({ error: `Your watchlist can hold up to ${MAX_ITEMS} instruments` }, { status: 409 });
  }

  await prisma.watchlistItem.upsert({
    where: { userId_symbol: { userId: account.id, symbol } },
    create: { userId: account.id, symbol },
    update: {},
  });
  const items = await prisma.watchlistItem.findMany({ where: { userId: account.id }, orderBy: { createdAt: "asc" }, select: { symbol: true } });
  return NextResponse.json({ symbols: items.map((item: Row) => item.symbol) }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const symbol = (req.nextUrl.searchParams.get("symbol") || "").trim().toUpperCase();
  if (!SYMBOL_PATTERN.test(symbol)) return NextResponse.json({ error: "Invalid instrument symbol" }, { status: 400 });

  await prisma.watchlistItem.deleteMany({ where: { userId: account.id, symbol } });
  const items = await prisma.watchlistItem.findMany({ where: { userId: account.id }, orderBy: { createdAt: "asc" }, select: { symbol: true } });
  return NextResponse.json({ symbols: items.map((item: Row) => item.symbol) });
}
