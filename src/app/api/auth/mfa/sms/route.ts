import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/session";
import { PENDING_COOKIE } from "@/lib/auth-cookies";
import { hashCode, deliverOtp, maskEmail, maskPhone } from "@/lib/mfa";
import { sealPreviewCode } from "@/lib/otp-preview";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Switch the pending challenge to SMS ("use another method").
 *
 * This issues a new code bound to the same challenge row: the emailed code is
 * invalidated, so two valid codes never exist at once. Explicitly reports
 * whether a number is on file instead of pretending an SMS was sent.
 */
export async function POST(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  if (!pendingToken) return NextResponse.json({ error: "Your sign-in session has expired.", code: "NO_PENDING" }, { status: 401 });
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session?.userId) return NextResponse.json({ error: "Your sign-in session has expired.", code: "NO_PENDING" }, { status: 401 });

  const rl = await rateLimit("auth-mfa-sms", session.userId, 3, 10 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many code requests. Please wait a few minutes." }, { status: 429 });

  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, email: true, phone: true } });
  if (!user) return NextResponse.json({ error: "Your sign-in session has expired.", code: "NO_PENDING" }, { status: 401 });
  if (!user.phone) {
    return NextResponse.json(
      { error: "No mobile number is on this account. Sign in with the emailed code instead.", code: "NO_PHONE" },
      { status: 409 },
    );
  }

  await prisma.opsChallenge.deleteMany({ where: { userId: user.id, purpose: { in: ["signup_mfa", "login_mfa"] }, consumedAt: null } });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.opsChallenge.create({
    data: {
      userId: user.id,
      purpose: "login_mfa",
      channel: "sms",
      destination: maskPhone(user.phone),
      codeHash: hashCode(code),
      codeCipher: sealPreviewCode(code),
      expiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });
  await deliverOtp({ channel: "sms", destination: user.phone, code, purpose: "login_mfa" });

  return NextResponse.json({ ok: true, channel: "sms", sentTo: maskPhone(user.phone), emailFallback: maskEmail(user.email), expiresInSeconds: 600 });
}
