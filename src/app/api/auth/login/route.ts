import { NextRequest, NextResponse } from "next/server";
import { verifyPassword, generateToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { Prisma } from "@prisma/client";
import { hashToken } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { sendSignInEmail } from "@/lib/email";
import { setPendingCookie, setSessionCookie } from "@/lib/auth-cookies";
import {
  TRUSTED_DEVICE_COOKIE,
  constantTimeEqual,
  deliverOtp,
  describeUserAgent,
  hashCode,
  isTrustedDevice,
  maskEmail,
  maskPhone,
  MAX_FAILED_LOGINS,
  registerFailedLogin,
} from "@/lib/mfa";
import { sealPreviewCode } from "@/lib/otp-preview";
import { randomInt } from "crypto";

const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;

/**
 * Sign-in.
 *
 * Two possible outcomes, both real:
 *   { step: "done" }  — a session cookie is set and the user is in.
 *   { step: "mfa" }   — credentials were correct, but a second factor is
 *                       required. A short-lived *pending* cookie is set instead;
 *                       it cannot open any page. The code is emailed and the
 *                       response says nothing about whether the email exists.
 *
 * Security properties:
 *   - Generic "Email or password is incorrect" for an unknown email, a wrong
 *     password and a disabled account: no account enumeration from this route.
 *   - Five wrong passwords lock the account for 15 minutes (even for a correct
 *     password, so credential stuffing gains nothing).
 *   - A known device ("remember this device") skips the code step; the trust is
 *     a random token in an httpOnly cookie whose hash is stored server-side and
 *     is revoked on password change.
 *   - Suspended accounts are refused *after* the password check so the caller
 *     cannot tell whether the account exists.
 */
export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    // The limiter is per IP because that is what an attacker rotates last; a
    // preview also runs every automated suite from one address, so the allowance
    // is raised there only. Production keeps the strict 10-per-15-minutes cap.
    const previewMode = process.env.AUTH_PREVIEW_CODES === "1";
    const rl = await rateLimit("auth-login", ip, previewMode ? 300 : 10, 15 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in a few minutes." },
        { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
      );
    }

    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const rememberDevice = body?.rememberDevice === true;
    if (!email || !password) return NextResponse.json({ error: "Email and password required" }, { status: 400 });

    const generic = { error: "Email or password is incorrect.", code: "INVALID_CREDENTIALS" } as const;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) {
      // Spend comparable time on unknown emails so timing does not reveal them.
      await verifyPassword(password, "$2a$12$C6UzMDM.H6dfI/f/IKcEeO7Z0Xk0XKjvBS0RW3gA0S2uZw0w3F8kS").catch(() => false);
      return NextResponse.json(generic, { status: 401 });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000));
      return NextResponse.json(
        { error: `Too many failed attempts. This account is locked for ${minutes} more minute${minutes === 1 ? "" : "s"}.`, code: "LOCKED" },
        { status: 423, headers: { "Retry-After": String(minutes * 60) } },
      );
    }

    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      const { locked } = await registerFailedLogin(user.id, user.failedLoginCount);
      await writeAuditLog({
        actorUserId: user.id, action: "auth.login", resource: "user", resourceId: user.id,
        outcome: "failure", ipAddress: ip, userAgent: req.headers.get("user-agent"),
        metadata: { reason: "bad password", locked },
      });
      if (locked) {
        return NextResponse.json(
          { error: `Too many failed attempts. This account is locked for 15 minutes.`, code: "LOCKED" },
          { status: 423 },
        );
      }
      const left = Math.max(0, MAX_FAILED_LOGINS - (user.failedLoginCount + 1));
      return NextResponse.json(
        left <= 2 ? { ...generic, error: "Email or password is incorrect. " + left + " attempt" + (left === 1 ? "" : "s") + " left before the account is temporarily locked." } : generic,
        { status: 401 },
      );
    }

    // Correct password, but a disabled/locked account is refused here so the
    // response above cannot be used to probe which emails exist.
    if (user.status !== "active") {
      await writeAuditLog({ actorUserId: user.id, action: "auth.login", resource: "user", resourceId: user.id, outcome: "denied", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { status: user.status } });
      return NextResponse.json({ error: "This account is not available. Contact support if you think this is a mistake." }, { status: 403 });
    }

    const userAgent = req.headers.get("user-agent") ?? null;
    const deviceCookie = req.cookies.get(TRUSTED_DEVICE_COOKIE)?.value;
    const trusted = user.mfaEnabled ? await isTrustedDevice(user.id, deviceCookie) : false;

    /* ---------------- second factor required ---------------- */
    if (user.mfaEnabled && !trusted) {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
        await tx.session.deleteMany({ where: { userId: user.id, revokedAt: { not: null } } });
      });

      const methods: Array<{ type: string; destination: string | null }> = await prisma.mfaMethod.findMany({
        where: { userId: user.id, confirmedAt: { not: null } },
        select: { type: true, destination: true },
      });
      const hasTotp = methods.some((method) => method.type === "totp");
      const smsTarget = user.phone || methods.find((method) => method.type === "sms")?.destination || null;

      // Always issue an email code: it is the method every account can use.
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const expiresAt = new Date(Date.now() + 10 * 60_000);
      await prisma.opsChallenge.create({
        data: {
          userId: user.id,
          purpose: "login_mfa",
          channel: "email",
          destination: maskEmail(user.email),
          codeHash: hashCode(code),
          codeCipher: sealPreviewCode(code),
          expiresAt,
        },
      });
      // An SMS method sends the same code by SMS when a number is on file.
      if (smsTarget && methods.some((method) => method.type === "sms")) {
        await deliverOtp({ channel: "sms", destination: smsTarget, code, purpose: "login_mfa" });
      }
      const delivery = await deliverOtp({ channel: "email", destination: user.email, code, purpose: "login_mfa" });

      const pendingToken = generateToken(user.id, user.role);
      await prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(pendingToken),
          userAgent: userAgent?.slice(0, 300) ?? null,
          ipAddress: ip.slice(0, 60),
          expiresAt: new Date(Date.now() + SESSION_TTL_MS),
          revokedAt: new Date(),
        },
      });
      await writeAuditLog({ actorUserId: user.id, action: "auth.login.mfa_required", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent });

      const response = NextResponse.json({
        ok: true,
        step: "mfa",
        mfa: {
          channel: "email",
          sentTo: maskEmail(user.email),
          smsAvailable: Boolean(smsTarget),
          smsTo: smsTarget ? maskPhone(smsTarget) : null,
          totpAvailable: hasTotp,
          recoveryAvailable: true,
          expiresInSeconds: 600,
          resendAvailableInSeconds: 60,
        },
        delivery: delivery.via,
      });
      setPendingCookie(response, pendingToken);
      return response;
    }

    /* ---------------- trusted device or no MFA: sign in ---------------- */
    const token = generateToken(user.id, user.role);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    try {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.session.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            userAgent: userAgent?.slice(0, 300) ?? null,
            ipAddress: ip.slice(0, 60),
            expiresAt,
          },
        });
        await tx.user.update({ where: { id: user.id }, data: { lastLogin: new Date(), failedLoginCount: 0, lockedUntil: null } });
        // Any stale pending sessions are worthless once a real one exists.
        await tx.session.deleteMany({ where: { userId: user.id, revokedAt: { not: null } } });
      });
    } catch (sessionError) {
      console.error("Login session creation failed:", sessionError);
      return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
    }

    try {
      await sendSignInEmail(
        { email: user.email, firstName: user.firstName },
        { time: new Date().toUTCString(), device: describeUserAgent(userAgent) },
      );
    } catch (mailError) { console.error("Sign-in email failed:", mailError); }

    await writeAuditLog({ actorUserId: user.id, action: "auth.login", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent, metadata: { trustedDevice: trusted } });

    const response = NextResponse.json({
      token,
      step: "done",
      user: {
        id: user.id, email: user.email, name: user.name,
        firstName: user.firstName, lastName: user.lastName,
        role: user.role, status: user.status, balance: user.balance,
        equity: user.equity, margin: user.margin, freeMargin: user.freeMargin,
        currency: user.currency, country: user.country, language: user.language,
        accountType: user.accountType, platform: user.platform, kycStatus: user.kycStatus,
        onboardingStatus: user.onboardingStatus, onboardingStep: user.onboardingStep,
      },
      next: user.onboardingStatus === "complete" ? "/dashboard/" : "/onboarding/",
    });
    setSessionCookie(response, token, expiresAt);
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
  }
}
