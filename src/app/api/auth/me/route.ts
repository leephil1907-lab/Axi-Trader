import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";

export const dynamic = "force-dynamic";

/** Returns the caller's account, re-read from PostgreSQL on every request. */
export async function GET(req: NextRequest) {
  try {
    const user = await getAccountUser(req);
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const documents = await getUserKycSummary(user.id);
    return NextResponse.json({ user, kyc: documents });
  } catch (err) {
    console.error("Auth me error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}

async function getUserKycSummary(userId: string) {
  const { prisma } = await import("@/lib/prisma");
  const [status, latest] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true } }),
    prisma.kycDocument.findFirst({
      where: { userId },
      orderBy: { submittedAt: "desc" },
      select: { id: true, type: true, status: true, submittedAt: true, rejectionReason: true, fileName: true },
    }),
  ]);
  return { status: status?.kycStatus ?? "not_started", latest };
}
