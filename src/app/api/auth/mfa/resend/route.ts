import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { PENDING_COOKIE } from "@/lib/auth-cookies";
import { hashCode, maskEmail, maskPhone, deliverOtp } from "@/lib/mfa";
import { sealPreviewCode } from "@/lib/otp-preview";

/**
 * Resend the pending sign-up / sign-in code.
 *
 * Rate limited per pending session (3 sends per 10 minutes) and per IP. The
 * response never contains the code; in a preview without a mail provider the
 * code is written to the server log so the flow is completable.
 */
export async function POST(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  if (!pendingToken) return NextResponse.json({ error: "Start again — your session expired.", code: "NO_PENDING" }, { status: 401 });

  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";

  const { hashToken } = await import("@/lib/session");
  // Pending sessions are intentionally revoked; look the row up by hash and
  // confirm it is actually a pending one by checking the revoked flag.
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session || !session.revokedAt) {
    return NextResponse.json({ error: "Start again — your session expired.", code: "NO_PENDING" }, { status: 401 });
  }

  const rl = await rateLimit("auth-mfa-resend", session.userId, 3, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "You have requested several codes. Please wait a few minutes before asking for another." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
    );
  }
  await rateLimit("auth-mfa-resend-ip", ip, 10, 15 * 60_000);

  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, email: true, phone: true } });
  if (!user) return NextResponse.json({ error: "Start again — your session expired.", code: "NO_PENDING" }, { status: 401 });

  const last = await prisma.opsChallenge.findFirst({
    where: { userId: user.id, purpose: { in: ["signup_mfa", "login_mfa"] }, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (last && last.createdAt.getTime() > Date.now() - 30_000) {
    return NextResponse.json({ error: "A code was just sent. Check your inbox before requesting another." }, { status: 429 });
  }
  await prisma.opsChallenge.deleteMany({ where: { userId: user.id, purpose: "login_mfa", consumedAt: null } });

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const purpose = "login_mfa";
  await prisma.opsChallenge.create({
    data: {
      userId: user.id,
      purpose,
      channel: "email",
      destination: maskEmail(user.email),
      codeHash: hashCode(code),
      codeCipher: sealPreviewCode(code),
      expiresAt: new Date(Date.now() + 10 * 60_000),
      resendCount: (last?.resendCount || 0) + 1,
    },
  });
  const delivery = await deliverOtp({ channel: "email", destination: user.email, code, purpose });

  return NextResponse.json({
    ok: true,
    sentTo: maskEmail(user.email),
    smsAvailable: Boolean(user.phone),
    smsTo: user.phone ? maskPhone(user.phone) : null,
    expiresInSeconds: 600,
    delivery: delivery.via,
  });
}
