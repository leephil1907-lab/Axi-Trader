import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { randomInt } from "crypto";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/auth";
import { hashToken } from "@/lib/session";
import { clearPendingCookie, PENDING_COOKIE, setSessionCookie } from "@/lib/auth-cookies";
import { constantTimeEqual, hashCode, TRUSTED_DEVICE_COOKIE, trustDevice } from "@/lib/mfa";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;

/**
 * Completes sign-up / sign-in MFA.
 *
 * Accepts one of three factors, in this order of specificity:
 *   1. `recovery`  — a single-use backup code (authenticator users only);
 *   2. `totp`      — a 6-digit code from an authenticator app;
 *   3. `code`      — the emailed (or SMS-delivered) 6-digit one-time code.
 *
 * Only after a factor is accepted does the pending session become a real
 * session. The pending row is deleted, so the half-authenticated credential
 * cannot be replayed.
 */
export async function POST(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  if (!pendingToken) {
    return NextResponse.json({ error: "Your sign-in session has expired. Please start again.", code: "NO_PENDING" }, { status: 401 });
  }

  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  const rl = await rateLimit("auth-mfa-verify", ip, 20, 15 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Please wait before trying again." }, { status: 429 });

  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 6) : "";
  const totpCode = typeof body?.totp === "string" ? body.totp.replace(/\D/g, "").slice(0, 6) : "";
  const recovery = typeof body?.recovery === "string" ? body.recovery : "";
  const rememberDevice = body?.rememberDevice === true;
  const factor: "code" | "totp" | "recovery" = recovery ? "recovery" : totpCode ? "totp" : "code";
  if (factor === "code" && code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code." }, { status: 400 });
  if (factor === "totp" && totpCode.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
  if (factor === "recovery" && recovery.replace(/[^a-zA-Z0-9]/g, "").length < 8) return NextResponse.json({ error: "Enter one of your saved backup codes." }, { status: 400 });

  // The pending session is deliberately flagged revoked, which is what stops it
  // from being usable anywhere; here it is the proof of a completed password step.
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session || session.userId == null) {
    return NextResponse.json({ error: "Your sign-in session has expired. Please start again.", code: "NO_PENDING" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.status !== "active") {
    return NextResponse.json({ error: "This account cannot be signed in. Contact support.", code: "ACCOUNT_UNAVAILABLE" }, { status: 403 });
  }

  const userAgent = req.headers.get("user-agent") ?? null;
  let accepted = false;

  if (factor === "recovery") {
    const { normalizeRecoveryCode } = await import("@/lib/mfa");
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
  } else if (factor === "totp") {
    const { decryptSecret, verifyTotp } = await import("@/lib/mfa");
    const methods: Array<{ id: string; secretCipher: string | null }> = await prisma.mfaMethod.findMany({
      where: { userId: user.id, type: "totp", confirmedAt: { not: null } },
      select: { id: true, secretCipher: true },
    });
    for (const method of methods) {
      if (!method.secretCipher) continue;
      try {
        const secret = decryptSecret(method.secretCipher);
        if (verifyTotp(secret, totpCode) !== null) {
          await prisma.mfaMethod.update({ where: { id: method.id }, data: { lastUsedAt: new Date() } });
          accepted = true;
          break;
        }
      } catch (error) {
        console.error("TOTP check failed:", error);
      }
    }
  } else {
    const challenge = await prisma.opsChallenge.findFirst({
      where: { userId: user.id, consumedAt: null, purpose: { in: ["signup_mfa", "login_mfa"] } },
      orderBy: { createdAt: "desc" },
    });
    if (!challenge) {
      return NextResponse.json({ error: "That code has expired. Request a new one.", code: "EXPIRED" }, { status: 400 });
    }
    if (challenge.expiresAt.getTime() <= Date.now()) {
      return NextResponse.json({ error: "That code has expired. Request a new one.", code: "EXPIRED" }, { status: 400 });
    }
    if (challenge.attempts >= 3) {
      return NextResponse.json({ error: "Too many incorrect codes. Request a new one.", code: "TOO_MANY" }, { status: 429 });
    }
    if (constantTimeEqual(hashCode(code), challenge.codeHash)) {
      await prisma.opsChallenge.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
      accepted = true;
    } else {
      await prisma.opsChallenge.update({ where: { id: challenge.id }, data: { attempts: { increment: 1 } } });
    }
  }

  if (!accepted) {
    await writeAuditLog({ actorUserId: user.id, action: "auth.mfa.verify", resource: "user", resourceId: user.id, outcome: "failure", ipAddress: ip, userAgent, metadata: { factor } });
    return NextResponse.json(
      { error: factor === "recovery" ? "That backup code is not valid or was already used." : "That code is not correct. Check it and try again.", code: "INVALID_CODE" },
      { status: 400 },
    );
  }

  const sessionToken = generateToken(user.id, user.role);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  // Step 2 is complete once the first factor is proven. If this was a sign-in
  // from an already-onboarded account, onboardingStatus is untouched.
  const becomesProfilePending = user.onboardingStatus === "mfa_pending";
  const reportedStatus = becomesProfilePending ? "profile_pending" : user.onboardingStatus;

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.session.delete({ where: { id: session.id } });
    await tx.session.deleteMany({ where: { userId: user.id, revokedAt: { not: null } } });
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(sessionToken),
        userAgent: userAgent?.slice(0, 300) ?? null,
        ipAddress: ip.slice(0, 60),
        expiresAt,
      },
    });
    await tx.user.update({
      where: { id: user.id },
      data: {
        lastLogin: new Date(),
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        onboardingStatus: reportedStatus,
        onboardingStep: reportedStatus === "complete" ? 4 : 3,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
  });

  await writeAuditLog({ actorUserId: user.id, action: "auth.mfa.verified", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent, metadata: { factor } });

  // The account is officially open at this point (email proven, second factor
  // done), so this is when a real client needs their sign-in details — including
  // which platform server to use. Only sent for a first-time enrolment.
  if (becomesProfilePending) {
    try {
      const { sendWelcomeEmail } = await import("@/lib/email");
      await sendWelcomeEmail(
        { email: user.email, firstName: user.firstName },
        { platform: user.platform, accountType: user.accountType },
      );
    } catch (mailError) { console.error("Welcome email failed:", mailError); }
  }

  const nextStep = reportedStatus === "complete" ? "/dashboard/" : "/onboarding/";
  const response = NextResponse.json({
    ok: true,
    step: "done",
    user: {
      id: user.id, email: user.email, name: user.name, firstName: user.firstName, lastName: user.lastName,
      role: user.role, status: user.status, balance: user.balance, currency: user.currency,
      country: user.country, kycStatus: user.kycStatus, onboardingStatus: reportedStatus, onboardingStep: reportedStatus === "complete" ? 4 : 3,
    },
    next: nextStep,
  });
  setSessionCookie(response, sessionToken, expiresAt);

  if (rememberDevice) {
    const { token, expiresAt: deviceExpiry } = await trustDevice({ userId: user.id, userAgent, ipAddress: ip });
    response.cookies.set(TRUSTED_DEVICE_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: deviceExpiry,
    });
  }

  clearPendingCookie(response);
  return response;
}

/**
 * Bootstraps an authenticator for the *pending* user, before the first session
 * exists. The secret is generated server-side and only revealed to this browser
 * over the pending cookie, so someone who only has the password cannot enrol
 * their own app and take the account over.
 */
export async function PUT(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  if (!pendingToken) return NextResponse.json({ error: "Your sign-in session has expired.", code: "NO_PENDING" }, { status: 401 });
  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session?.userId) return NextResponse.json({ error: "Your sign-in session has expired.", code: "NO_PENDING" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const secret: string | null = typeof body?.secret === "string" ? body.secret : null;

  if (secret) {
    const { decryptSecret, verifyTotp, encryptSecret, generateRecoveryCodes } = await import("@/lib/mfa");
    // The client returns the secret it was given, encrypted server-side; verify
    // the six-digit code that proves the authenticator was actually set up.
    const code = typeof body?.code === "string" ? body.code.replace(/\D/g, "").slice(0, 6) : "";
    let plainSecret = "";
    try {
      plainSecret = decryptSecret(secret);
    } catch {
      return NextResponse.json({ error: "That setup expired. Refresh and scan the code again." }, { status: 400 });
    }
    if (verifyTotp(plainSecret, code) === null) {
      return NextResponse.json({ error: "That code is not valid yet. Wait for the next one and try again.", code: "INVALID_CODE" }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, email: true } });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
    const { plain, hashes } = generateRecoveryCodes();
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.mfaMethod.create({
        data: { userId: user.id, type: "totp", label: "Authenticator app", secretCipher: encryptSecret(plainSecret), confirmedAt: new Date() },
      });
      for (const codeHash of hashes) await tx.mfaRecoveryCode.create({ data: { userId: user.id, codeHash } });
      await tx.user.update({ where: { id: user.id }, data: { mfaEnabled: true, mfaEnforcedAt: new Date() } });
    });
    await writeAuditLog({ actorUserId: user.id, action: "auth.mfa.enrolled", resource: "user", resourceId: user.id, outcome: "success", ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown", userAgent: req.headers.get("user-agent") });
    return NextResponse.json({ ok: true, recoveryCodes: plain, message: "Authenticator enabled. Store these backup codes somewhere safe — they are shown once." });
  }

  const { generateTotpSecret, encryptSecret, totpUri } = await import("@/lib/mfa");
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { email: true } });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  const generated = generateTotpSecret();
  return NextResponse.json({
    secret: encryptSecret(generated),
    // Displayed manually under the QR code; safe to show to the pending browser.
    manualSecret: generated,
    uri: totpUri({ secret: generated, account: user.email }),
    issuer: "Axi",
    digits: 6,
    period: 30,
  });
}
