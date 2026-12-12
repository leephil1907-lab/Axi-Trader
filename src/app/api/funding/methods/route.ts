import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function getUser(req: NextRequest) {
  const user = await getAccountUser(req);
  return user ? { userId: user.id, role: user.role } : null;
}

const split = (value?: string | null) => (value || "").split(",").map(v => v.trim().toUpperCase()).filter(Boolean);

type FundingMethodRecord = Awaited<ReturnType<typeof prisma.fundingMethod.findMany>>[number];

export async function GET(req: NextRequest) {
  try {
    const decoded = await getUser(req);
    if (!decoded) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { country: true, currency: true } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const country = (user.country || "US").trim().toUpperCase();
    const currency = (user.currency || "USD").trim().toUpperCase();
    const methods = await prisma.fundingMethod.findMany({ where: { enabled: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
    const available = methods.filter((m: FundingMethodRecord) => {
      const countries = split(m.countries);
      const currencies = split(m.currencies);
      const global = countries.includes("*") || countries.includes("ALL");
      return (global || !countries.length || countries.includes(country)) && (!currencies.length || currencies.includes("*") || currencies.includes("ALL") || currencies.includes(currency));
    }).map((m: FundingMethodRecord) => {
      // Request-issued methods must not ship their receiving account to the
      // browser. The account is only revealed after an admin issues it for a
      // specific request, and it expires.
      const requestBased = Boolean(m.detailsOnRequest);
      return {
        id: m.id, key: m.key, name: m.name, type: m.type,
        minAmount: m.minAmount, maxAmount: m.maxAmount,
        instructions: m.instructions,
        asset: m.asset, network: m.network,
        // Published receiving details only for methods that are not request-based.
        walletAddress: requestBased ? null : m.walletAddress,
        bankName: requestBased ? null : m.bankName,
        bankAccountName: requestBased ? null : m.bankAccountName,
        bankAccount: requestBased ? null : m.bankAccount,
        bankRouting: requestBased ? null : m.bankRouting,
        bankSwift: requestBased ? null : m.bankSwift,
        payeeName: requestBased ? null : m.payeeName,
        payeeAccount: requestBased ? null : m.payeeAccount,
        stripeEnabled: m.stripeEnabled, stripePublicKey: m.stripePublicKey, logoUrl: m.logoUrl,
        detailsOnRequest: requestBased,
      };
    });
    return NextResponse.json({ country, currency, methods: available });
  } catch (error) {
    console.error("Funding methods error", error);
    return NextResponse.json({ error: "Failed to load funding methods" }, { status: 500 });
  }
}
