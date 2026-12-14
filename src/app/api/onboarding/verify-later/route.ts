import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * "Verify later" — the explicit, recorded decision to defer identity checks.
 *
 * Axi lets applicants defer KYC and complete it from the funding flow. The
 * portal is therefore fully usable, but funding stays locked until the account
 * is verified; that gate is enforced in the transactions API, not here, so
 * deferring never bypasses it.
 */
export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: account.id },
    select: { onboardingStatus: true, kycStatus: true, profile: { select: { completedAt: true } } },
  });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.kycStatus === "verified") {
    return NextResponse.json({ ok: true, status: "complete", message: "Your identity is already verified." });
  }
  if (!user.profile) {
    return NextResponse.json({ error: "Complete your profile before deferring verification.", code: "PROFILE_INCOMPLETE" }, { status: 409 });
  }

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.user.update({
      where: { id: account.id },
      data: { onboardingStatus: "verification_deferred", onboardingStep: 4 },
    });
    await writeAuditLog(
      {
        actorUserId: account.id, action: "onboarding.verification_deferred", resource: "user", resourceId: account.id,
        outcome: "success", ipAddress: (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "unknown",
        userAgent: req.headers.get("user-agent"),
      },
      tx,
    );
  });

  return NextResponse.json({
    ok: true,
    status: "verification_deferred",
    message: "You can finish verification any time from Verify identity. Deposits and withdrawals stay locked until then.",
  });
}
