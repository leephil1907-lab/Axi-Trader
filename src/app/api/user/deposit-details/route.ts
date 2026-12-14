import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { requestOrigin, sendAdminNotification } from "@/lib/email";
import { alertOperators } from "@/lib/alerts";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const dynamic = "force-dynamic";

/**
 * Deposit-detail requests for instant-transfer wallets (Skrill, Neteller and
 * similar).
 *
 * These methods do not publish a static receiving account: an operator issues the
 * details per request and can rotate them. So this endpoint:
 *
 *   POST — the client asks for details for a `detailsOnRequest` method. Creates a
 *          pending request, notifies the admin, and returns the request state.
 *   GET  — the client reads their own requests and sees the details only once an
 *          admin has issued them, and only while the issued details are unexpired.
 *
 * Nothing here credits a balance. Money movement is still an admin-verified
 * transaction, and a deposit against issued details becomes a normal pending
 * funding record.
 */

const DESTINATION_MAX = 300;

async function auth(req: NextRequest) {
  const user = await getAccountUser(req);
  return user ? { userId: user.id } : null;
}

export async function GET(req: NextRequest) {
  const decoded = await auth(req);
  if (!decoded) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const method = String(new URL(req.url).searchParams.get("method") || "").trim().toLowerCase();
  const requests = await prisma.depositDetailRequest.findMany({
    where: { userId: decoded.userId, ...(method ? { methodKey: method } : {}) },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const now = Date.now();
  return NextResponse.json({
    requests: requests.map((row: Row) => {
      const issued = row.status === "issued" && Boolean(row.details);
      const expired = row.expiresAt ? row.expiresAt.getTime() < now : false;
      return {
        id: row.id,
        methodKey: row.methodKey,
        amount: row.amount,
        currency: row.currency,
        status: expired && issued ? "expired" : row.status,
        // Only reveal issued details to their owner, only while valid.
        details: issued && !expired ? row.details : null,
        issuedAt: row.issuedAt,
        expiresAt: row.expiresAt,
        // Never expose the reviewer's internal note.
        declineReason: row.status === "declined" ? row.declineReason : null,
        createdAt: row.createdAt,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const decoded = await auth(req);
  if (!decoded) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await rateLimit("deposit-details", decoded.userId, 5, 60 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many detail requests. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const methodKey = String(body.method || "").trim().toLowerCase();
  const amount = Number(body.amount) || 0;
  const currency = String(body.currency || "USD").trim().toUpperCase();

  if (!/^[a-z0-9._-]{2,80}$/.test(methodKey)) {
    return NextResponse.json({ error: "Select a valid funding method" }, { status: 400 });
  }
  if (amount < 0 || amount > 100_000_000) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return NextResponse.json({ error: "Invalid currency" }, { status: 400 });
  }

  const fundingMethod = await prisma.fundingMethod.findFirst({ where: { key: methodKey, enabled: true } });
  if (!fundingMethod) {
    return NextResponse.json({ error: "This funding method is currently unavailable" }, { status: 409 });
  }
  if (!fundingMethod.detailsOnRequest) {
    return NextResponse.json(
      { error: "This method publishes its details directly and does not need a request." },
      { status: 409 },
    );
  }

  // Re-use an outstanding issued request for the same method if it is still valid,
  // so a client refreshing the page does not spam the operator.
  const existing = await prisma.depositDetailRequest.findFirst({
    where: { userId: decoded.userId, methodKey, status: "issued", expiresAt: { gt: new Date() } },
    orderBy: { issuedAt: "desc" },
  });
  if (existing) {
    return NextResponse.json({ request: existing, reused: true }, { status: 200 });
  }

  const request = await prisma.depositDetailRequest.create({
    data: {
      userId: decoded.userId,
      methodKey,
      amount,
      currency,
      amountRequested: amount > 0,
      status: "pending",
    },
  });

  await writeAuditLog({
    actorUserId: decoded.userId,
    action: "deposit_details.requested",
    resource: "deposit_detail_request",
    resourceId: request.id,
    outcome: "success",
    metadata: { methodKey, amount, currency },
  });

  const account = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { email: true, firstName: true, name: true },
  });
  void sendAdminNotification(
    `Deposit details requested — ${fundingMethod.name}`,
    "A client asked for deposit details for an instant-transfer method.",
    "Issue the receiving account for this request in the admin dashboard. The client cannot see it until you do, and it expires automatically.",
    [
      ["Client", `${account?.name || account?.firstName || "—"} (${account?.email || decoded.userId})`],
      ["Method", `${fundingMethod.name} (${methodKey})`],
      ["Amount", amount > 0 ? `${amount.toFixed(2)} ${currency}` : "Not specified"],
      ["Request", request.id],
    ],
    "Open admin dashboard",
    requestOrigin(req),
  );

  void alertOperators("Deposit details requested", [
    ["Client", `${account?.email || decoded.userId}`],
    ["Method", `${fundingMethod.name} (${methodKey})`],
    ["Amount", amount > 0 ? `${amount.toFixed(2)} ${currency}` : "Not specified"],
  ]);

  return NextResponse.json({ request, reused: false }, { status: 201 });
}
