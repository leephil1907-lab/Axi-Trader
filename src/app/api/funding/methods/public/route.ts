import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Public funding-method summary for the pricing page.
 *
 * Deliberately exposes only non-sensitive fields: no wallet addresses, bank
 * account numbers, payee details or Stripe keys leave the server here.
 */
export async function GET() {
  try {
    const methods = await prisma.fundingMethod.findMany({
      where: { enabled: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, type: true, minAmount: true, maxAmount: true, countries: true, currencies: true },
    });
    return NextResponse.json({ methods });
  } catch {
    return NextResponse.json({ error: "Funding methods are unavailable" }, { status: 503 });
  }
}
