import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { sendAdminNotification } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const dynamic = "force-dynamic";

/**
 * Admin: issue or decline deposit-detail requests.
 *
 * Issuing is the only way a client ever sees an instant-transfer receiving
 * account. The details are stored verbatim, given an expiry, and attributed to
 * the admin who issued them. Every action is audit-logged.
 */

type DetailPayload = {
  accountName?: string;
  accountOrHandle?: string;
  bankName?: string;
  reference?: string;
  note?: string;
};

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const status = String(new URL(req.url).searchParams.get("status") || "pending").trim();
  const requests = await prisma.depositDetailRequest.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true, name: true, firstName: true } } },
  });

  // An expired-but-issued request must not look actionable.
  const now = Date.now();
  return NextResponse.json({
    requests: requests.map((row: Row) => ({
      ...row,
      effectiveStatus:
        row.status === "issued" && row.expiresAt && row.expiresAt.getTime() < now ? "expired" : row.status,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await rateLimit("admin-deposit-details", admin.id, 60, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many actions. Please slow down." }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const id = String(body.id || "").trim();
  const action = String(body.action || "").trim();
  if (!id || (action !== "issue" && action !== "decline")) {
    return NextResponse.json({ error: "Provide a request id and action of issue or decline" }, { status: 400 });
  }

  const request = await prisma.depositDetailRequest.findUnique({ where: { id } });
  if (!request) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  if (request.status !== "pending") {
    return NextResponse.json({ error: `This request is already ${request.status}.` }, { status: 409 });
  }

  if (action === "decline") {
    const reason = String(body.reason || "").trim().slice(0, 300);
    if (!reason) return NextResponse.json({ error: "A decline reason is required" }, { status: 400 });
    const updated = await prisma.depositDetailRequest.update({
      where: { id },
      data: { status: "declined", declineReason: reason, issuedBy: admin.email },
    });
    await writeAuditLog({
      actorUserId: admin.id,
      action: "deposit_details.declined",
      resource: "deposit_detail_request",
      resourceId: id,
      outcome: "success",
      metadata: { methodKey: request.methodKey, reason },
    });
    return NextResponse.json({ request: updated });
  }

  // --- issue ---
  const raw = (body.details || {}) as DetailPayload;
  const details: DetailPayload = {
    accountName: String(raw.accountName || "").trim().slice(0, 120),
    accountOrHandle: String(raw.accountOrHandle || "").trim().slice(0, 160),
    bankName: String(raw.bankName || "").trim().slice(0, 120),
    reference: String(raw.reference || "").trim().slice(0, 80),
    note: String(raw.note || "").trim().slice(0, 300),
  };
  if (!details.accountOrHandle) {
    return NextResponse.json({ error: "The receiving account or handle is required to issue details" }, { status: 400 });
  }

  const ttlHours = Number(process.env.DEPOSIT_INSTRUCTIONS_TTL_HOURS || 24);
  const expiry = new Date(Date.now() + (Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 24) * 3600_000);

  const updated = await prisma.depositDetailRequest.update({
    where: { id },
    data: {
      status: "issued",
      details: JSON.stringify(details),
      issuedAt: new Date(),
      issuedBy: admin.email,
      expiresAt: expiry,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    action: "deposit_details.issued",
    resource: "deposit_detail_request",
    resourceId: id,
    outcome: "success",
    // Log that details were issued, not the details themselves.
    metadata: { methodKey: request.methodKey, expiresAt: expiry.toISOString() },
  });

  const account = await prisma.user.findUnique({ where: { id: request.userId }, select: { email: true } });
  void sendAdminNotification(
    `Deposit details issued — ${request.methodKey}`,
    "You issued receiving details for an instant-transfer deposit request.",
    "The client can now see these details until they expire. This is not a payment confirmation.",
    [
      ["Client", account?.email || request.userId],
      ["Method", request.methodKey],
      ["Expires", expiry.toISOString()],
      ["Request", id],
    ],
  );

  return NextResponse.json({ request: updated });
}
