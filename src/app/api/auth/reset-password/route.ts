import { NextRequest, NextResponse } from "next/server";
import { createHash, randomInt, timingSafeEqual } from "crypto";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { sendPasswordChangedEmail } from "@/lib/email";
import { revokeAllSessions } from "@/lib/session";
import {
  constantTimeEqual, decryptSecret, deliverOtp, hashCode, maskEmail, maskPhone,
  normalizeRecoveryCode, passwordIssues, revokeTrustedDevices, verifyTotp,
} from "@/lib/mfa";
import { sealPreviewCode } from "@/lib/otp-preview";
import {
  issueResetTicket, readResetTicket, RESET_TICKET_COOKIE, resetTicketCookieOptions,
} from "@/lib/password-reset-ticket";

export const dynamic = "force-dynamic";

const GENERIC_CODE_ERROR = "That code is not valid or has expired. Request a new one.";

function ipOf(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

function hashedCode(code: string): Buffer {
  return createHash("sha256").update(code).digest();
}

/**
 * Password reset, in three gated steps.
 *
 *   action "verify-code"   — the emailed 6-digit code is checked. A signed,
 *                            httpOnly ticket records that this browser passed it,
 *                            and a second factor is issued (authenticator, backup
 *                            code or a step-up code) because knowing the mailbox
 *                            must not be enough to take over a trading account.
 *   action "verify-mfa"    — the second factor is checked and the ticket advances.
 *   action "set-password"  — only a ticket at stage mfa_ok can reach this branch.
 *
 * Setting the password revokes every session and every trusted device: a reset is
 * exactly the moment an intruder would be sitting on a live cookie.
 */
export async function POST(req: NextRequest) {
  try {
    const ip = ipOf(req);
    const body = await req.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action : "";

    if (action === "verify-code") return verifyCode(req, body, ip);
    if (action === "verify-mfa") return verifyMfa(req, body, ip);
    if (action === "resend-mfa") return resendMfa(req, ip);
    if (action === "set-password") return setPassword(req, body, ip);

    return NextResponse.json({ error: "Unknown request" }, { status: 400 });
  } catch (error) {
    console.error("Reset password error", error);
    return NextResponse.json({ error: "Unable to reset password" }, { status: 500 });
  }
}

/* -------------------------------------------------------------------------- */
/* Step 1 — the emailed code                                                  */
/* -------------------------------------------------------------------------- */

async function verifyCode(req: NextRequest, body: any, ip: string) {
  const rl = await rateLimit("auth-reset-code", ip, 15, 60 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 6) : "";
  if (!email || code.length !== 6) return NextResponse.json({ error: "Your email and the 6-digit code are required." }, { status: 400 });

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, status: true, email: true, phone: true, firstName: true },
  });
  if (!user || user.status !== "active") return NextResponse.json({ error: GENERIC_CODE_ERROR }, { status: 400 });

  const record = await prisma.passwordResetToken.findFirst({
    where: { userId: user.id, usedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const matches = record !== null && record.attempts < 5 && record.expiresAt.getTime() > Date.now() &&
    (() => {
      try {
        const expected = Buffer.from(record.codeHash, "hex");
        const candidate = hashedCode(code);
        return expected.length === candidate.length && timingSafeEqual(expected, candidate);
      } catch { return false; }
    })();

  if (!record || !matches) {
    if (record && record.expiresAt.getTime() > Date.now() && !record.usedAt) {
      await prisma.passwordResetToken.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
    }
    await writeAuditLog({ actorUserId: user.id, action: "auth.password_reset.code_failed", resource: "user", resourceId: user.id, outcome: "failure", ipAddress: ip, userAgent: req.headers.get("user-agent") });
    return NextResponse.json({ error: GENERIC_CODE_ERROR }, { status: 400 });
  }

  // The code was right, but the password is not reset from it. A second factor is
  // issued now; the ticket is only allowed to advance, not to finish.
  const methods: Array<{ type: string; destination: string | null }> = await prisma.mfaMethod.findMany({
    where: { userId: user.id, confirmedAt: { not: null } },
    select: { type: true, destination: true },
  });
  const totpAvailable = methods.some((method) => method.type === "totp");
  const smsMethod = methods.find((method) => method.type === "sms");
  const smsTarget = smsMethod?.destination || user.phone || null;

  await prisma.opsChallenge.deleteMany({ where: { userId: user.id, purpose: "reset_mfa", consumedAt: null } });
  const stepUp = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.opsChallenge.create({
    data: {
      userId: user.id,
      purpose: "reset_mfa",
      channel: "email",
      destination: maskEmail(user.email),
      codeHash: hashCode(stepUp),
      codeCipher: sealPreviewCode(stepUp),
      expiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });
  const delivery = await deliverOtp({ channel: "email", destination: user.email, code: stepUp, purpose: "reset_mfa" });

  const { value, expiresAt } = issueResetTicket({ tokenId: record.id, userId: user.id, stage: "code_ok" });
  const response = NextResponse.json({
    ok: true,
    step: "mfa",
    mfa: {
      email: maskEmail(user.email),
      sentTo: maskEmail(user.email),
      totpAvailable,
      smsAvailable: Boolean(smsTarget),
      smsTo: smsTarget ? maskPhone(smsTarget) : null,
      delivery: delivery.via,
      expiresInSeconds: 600,
    },
  });
  response.cookies.set(RESET_TICKET_COOKIE, value, resetTicketCookieOptions(expiresAt));
  await writeAuditLog({ actorUserId: user.id, action: "auth.password_reset.code_verified", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent") });
  return response;
}

/* -------------------------------------------------------------------------- */
/* Step 2 — the second factor                                                 */
/* -------------------------------------------------------------------------- */

async function verifyMfa(req: NextRequest, body: any, ip: string) {
  const ticket = readResetTicket(req.cookies.get(RESET_TICKET_COOKIE)?.value);
  if (!ticket || ticket.stage !== "code_ok") {
    return NextResponse.json({ error: "Your reset session expired. Start again.", code: "NO_TICKET" }, { status: 401 });
  }
  const rl = await rateLimit(`auth-reset-mfa:${ticket.userId}`, ticket.userId, 15, 15 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Please wait before trying again." }, { status: 429 });

  const totpCode = typeof body?.totp === "string" ? body.totp.replace(/\D/g, "").slice(0, 6) : "";
  const recovery = typeof body?.recovery === "string" ? body.recovery : "";
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 6) : "";
  const factor: "totp" | "recovery" | "code" = recovery ? "recovery" : totpCode ? "totp" : "code";
  if (factor === "totp" && totpCode.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
  if (factor === "recovery" && normalizeRecoveryCode(recovery).length < 8) return NextResponse.json({ error: "Enter one of your saved backup codes." }, { status: 400 });
  if (factor === "code" && code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code we sent you." }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: ticket.userId }, select: { id: true, status: true, email: true, firstName: true } });
  if (!user || user.status !== "active") return NextResponse.json({ error: "This account cannot be reset. Contact support." }, { status: 403 });

  let accepted = false;
  if (factor === "totp") {
    const methods = await prisma.mfaMethod.findMany({
      where: { userId: user.id, type: "totp", confirmedAt: { not: null } },
      select: { id: true, secretCipher: true },
    });
    for (const method of methods) {
      if (!method.secretCipher) continue;
      try {
        if (verifyTotp(decryptSecret(method.secretCipher), totpCode) !== null) {
          await prisma.mfaMethod.update({ where: { id: method.id }, data: { lastUsedAt: new Date() } });
          accepted = true;
          break;
        }
      } catch (error) { console.error("Reset TOTP check failed:", error); }
    }
  } else if (factor === "recovery") {
    const hashed = hashCode(normalizeRecoveryCode(recovery));
    const rows: Array<{ id: string; codeHash: string }> = await prisma.mfaRecoveryCode.findMany({
      where: { userId: user.id, usedAt: null },
      select: { id: true, codeHash: true },
    });
    const match = rows.find((row) => constantTimeEqual(row.codeHash, hashed));
    if (match) {
      await prisma.mfaRecoveryCode.update({ where: { id: match.id }, data: { usedAt: new Date() } });
      accepted = true;
    }
  } else {
    const challenge = await prisma.opsChallenge.findFirst({
      where: { userId: user.id, purpose: "reset_mfa", consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!challenge) return NextResponse.json({ error: "That code expired. Request a new one.", code: "EXPIRED" }, { status: 400 });
    if (challenge.expiresAt.getTime() <= Date.now()) return NextResponse.json({ error: "That code expired. Request a new one.", code: "EXPIRED" }, { status: 400 });
    if (challenge.attempts >= 3) return NextResponse.json({ error: "Too many incorrect codes. Request a new one.", code: "TOO_MANY" }, { status: 429 });
    if (constantTimeEqual(hashCode(code), challenge.codeHash)) {
      await prisma.opsChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
      accepted = true;
    } else {
      await prisma.opsChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    }
  }

  if (!accepted) {
    await writeAuditLog({ actorUserId: user.id, action: "auth.password_reset.mfa_failed", resource: "user", resourceId: user.id, outcome: "failure", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { factor } });
    return NextResponse.json(
      { error: factor === "recovery" ? "That backup code is not valid or was already used." : "That code is not correct. Check it and try again.", code: "INVALID_CODE" },
      { status: 400 },
    );
  }

  const { value, expiresAt } = issueResetTicket({ tokenId: ticket.tokenId, userId: user.id, stage: "mfa_ok" });
  const response = NextResponse.json({ ok: true, step: "password" });
  response.cookies.set(RESET_TICKET_COOKIE, value, resetTicketCookieOptions(expiresAt));
  await writeAuditLog({ actorUserId: user.id, action: "auth.password_reset.mfa_verified", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { factor } });
  return response;
}

/* -------------------------------------------------------------------------- */
/* Resend the step-up code                                                    */
/* -------------------------------------------------------------------------- */

async function resendMfa(req: NextRequest, ip: string) {
  const ticket = readResetTicket(req.cookies.get(RESET_TICKET_COOKIE)?.value);
  if (!ticket || ticket.stage !== "code_ok") {
    return NextResponse.json({ error: "Your reset session expired. Start again.", code: "NO_TICKET" }, { status: 401 });
  }
  const rl = await rateLimit(`auth-reset-resend:${ticket.userId}`, ticket.userId, 3, 10 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many codes requested. Wait a few minutes." }, { status: 429 });

  const user = await prisma.user.findUnique({ where: { id: ticket.userId }, select: { id: true, email: true } });
  if (!user) return NextResponse.json({ error: "Your reset session expired. Start again.", code: "NO_TICKET" }, { status: 401 });

  await prisma.opsChallenge.deleteMany({ where: { userId: user.id, purpose: "reset_mfa", consumedAt: null } });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.opsChallenge.create({
    data: {
      userId: user.id,
      purpose: "reset_mfa",
      channel: "email",
      destination: maskEmail(user.email),
      codeHash: hashCode(code),
      codeCipher: sealPreviewCode(code),
      expiresAt: new Date(Date.now() + 10 * 60_000),
      resendCount: 1,
    },
  });
  const delivery = await deliverOtp({ channel: "email", destination: user.email, code, purpose: "reset_mfa" });
  return NextResponse.json({ ok: true, sentTo: maskEmail(user.email), delivery: delivery.via, expiresInSeconds: 600 });
}

/* -------------------------------------------------------------------------- */
/* Step 3 — the new password                                                  */
/* -------------------------------------------------------------------------- */

async function setPassword(req: NextRequest, body: any, ip: string) {
  const ticket = readResetTicket(req.cookies.get(RESET_TICKET_COOKIE)?.value);
  if (!ticket || ticket.stage !== "mfa_ok") {
    return NextResponse.json({ error: "Your reset session expired. Start again.", code: "NO_TICKET" }, { status: 401 });
  }
  const rl = await rateLimit("auth-reset-password", ip, 10, 60 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (newPassword.length > 128) return NextResponse.json({ error: "Password must be 128 characters or fewer." }, { status: 400 });
  const issues = passwordIssues(newPassword);
  if (issues.length) return NextResponse.json({ error: `Your password needs ${issues.join(", ")}.` }, { status: 400, headers: { "X-Policy": "password" } });

  // The ticket can outlive a used token row; both must still be valid.
  const record = await prisma.passwordResetToken.findUnique({ where: { id: ticket.tokenId } });
  if (!record || record.userId !== ticket.userId || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: "That reset link has expired. Request a new one.", code: "EXPIRED" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: ticket.userId }, select: { id: true, email: true, firstName: true, status: true } });
  if (!user || user.status !== "active") return NextResponse.json({ error: "This account cannot be reset. Contact support." }, { status: 403 });

  const hashed = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      // A successful reset clears the lockout: the owner is proving control with
      // the mailbox and the second factor, not with the forgotten password.
      data: { password: hashed, failedLoginCount: 0, lockedUntil: null },
    }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null, id: { not: record.id } } }),
    prisma.opsChallenge.deleteMany({ where: { userId: user.id, purpose: "reset_mfa" } }),
  ]);

  // Everything that was signed in before this moment is signed out, and every
  // remembered device is forgotten — that is the point of a reset.
  const [sessions, devices] = await Promise.all([
    revokeAllSessions(user.id),
    revokeTrustedDevices(user.id),
  ]);

  await writeAuditLog({
    actorUserId: user.id, action: "auth.password_reset.completed", resource: "user", resourceId: user.id,
    outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"),
    metadata: { sessionsRevoked: sessions, devicesRevoked: devices },
  });
  try {
    await sendPasswordChangedEmail({ email: user.email, firstName: user.firstName });
  } catch (mailError) { console.error("Password-changed email failed:", mailError); }

  const response = NextResponse.json({
    ok: true,
    message: "Password updated. Sign in with your new password.",
    sessionsRevoked: sessions,
  });
  response.cookies.set(RESET_TICKET_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
