import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/session";
import { PENDING_COOKIE } from "@/lib/auth-cookies";
import { maskEmail, maskPhone } from "@/lib/mfa";

/** Reports what the pending sign-up/sign-in expects next, and how it can be completed. */
export async function GET(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  if (!pendingToken) return NextResponse.json({ error: "No sign-in in progress.", code: "NO_PENDING" }, { status: 401 });

  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session?.userId) return NextResponse.json({ error: "No sign-in in progress.", code: "NO_PENDING" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true, phone: true, onboardingStatus: true, mfaEnabled: true },
  });
  if (!user) return NextResponse.json({ error: "No sign-in in progress.", code: "NO_PENDING" }, { status: 401 });

  const methods: Array<{ type: string }> = await prisma.mfaMethod.findMany({ where: { userId: session.userId, confirmedAt: { not: null } }, select: { type: true } });
  const challenge = await prisma.opsChallenge.findFirst({
    where: { userId: session.userId, consumedAt: null, purpose: { in: ["signup_mfa", "login_mfa"] } },
    orderBy: { createdAt: "desc" },
    select: { channel: true, destination: true, attempts: true },
  });

  return NextResponse.json({
    stage: "mfa",
    purpose: user.onboardingStatus === "mfa_pending" ? "signup" : "login",
    email: maskEmail(user.email),
    smsTo: user.phone ? maskPhone(user.phone) : null,
    channel: challenge?.channel || "email",
    sentTo: challenge?.destination || maskEmail(user.email),
    attemptsUsed: challenge?.attempts || 0,
    attemptsLeft: Math.max(0, 3 - (challenge?.attempts || 0)),
    totpAvailable: methods.some((method) => method.type === "totp"),
  });
}
