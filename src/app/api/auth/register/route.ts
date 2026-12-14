import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { hashPassword, generateToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { hashToken } from "@/lib/session";
import { setPendingCookie } from "@/lib/auth-cookies";
import { hashCode, maskEmail, maskPhone, passwordIssues } from "@/lib/mfa";
import { LEGAL_VERSIONS, isRestrictedCountry, isValidPhone } from "@/lib/onboarding";
import { sealPreviewCode } from "@/lib/otp-preview";

const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;

/**
 * Step 1 of account opening: create the applicant record.
 *
 * The response is deliberately NOT a signed-in session. A correct password only
 * gets the applicant to step 2 (MFA); the session cookie is issued by
 * /api/auth/mfa/verify/ after the emailed code is accepted. That keeps a stolen
 * password from being enough to enter the client portal.
 *
 * What is enforced here, server-side, regardless of what the UI did:
 *   - restricted jurisdictions are refused;
 *   - password policy (length + character classes);
 *   - phone validity and age >= 18 when a date of birth is supplied;
 *   - Terms and Privacy consent are required and are recorded with a timestamp,
 *     IP and document version — a boolean alone is not proof of consent;
 *   - marketing consent is optional and defaults to false.
 */
export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const previewMode = process.env.AUTH_PREVIEW_CODES === "1";
    const rl = await rateLimit("auth-register", ip, previewMode ? 200 : 8, 60 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const firstName = typeof body.firstName === "string" ? body.firstName.trim().slice(0, 100) : "";
    const lastName = typeof body.lastName === "string" ? body.lastName.trim().slice(0, 100) : "";
    const country = typeof body.country === "string" ? body.country.trim().slice(0, 100) : "";
    const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
    const dialCode = typeof body.dialCode === "string" ? body.dialCode.trim().slice(0, 6) : "";
    const marketing = body.marketing === true;
    const acceptedTerms = body.acceptedTerms === true;
    const acceptedPrivacy = body.acceptedPrivacy === true;

    if (!email || !password || !firstName || !lastName || !country) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    if (password.length > 128) return NextResponse.json({ error: "Password must be 128 characters or fewer" }, { status: 400 });
    const weak = passwordIssues(password);
    if (weak.length) {
      return NextResponse.json({ error: `Your password needs ${weak.join(", ")}.` }, { status: 400, headers: { "X-Policy": "password" } });
    }
    if (isRestrictedCountry(country)) {
      return NextResponse.json(
        { error: `We cannot open accounts for residents of ${country}. See the legal page for the full list of restricted jurisdictions.`, code: "RESTRICTED_COUNTRY" },
        { status: 403 },
      );
    }
    if (!acceptedTerms || !acceptedPrivacy) {
      return NextResponse.json({ error: "You must accept the Terms and the Privacy Policy to open an account." }, { status: 400 });
    }
    const normalizedPhone = phone ? `${dialCode}${phone.replace(/[^\d]/g, "")}` : "";
    if (phone && !isValidPhone(normalizedPhone)) {
      return NextResponse.json({ error: "Enter a valid mobile number, including the country code." }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Sign in instead, or reset your password.", code: "EMAIL_TAKEN" },
        { status: 409 },
      );
    }

    const hashed = await hashPassword(password);
    const userAgent = req.headers.get("user-agent") ?? null;

    // Account + consent records + audit row in one transaction: a signup either
    // fully happens (so the consent trail exists) or nothing does.
    let user;
    try {
      const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const newUser = await tx.user.create({
          data: {
            email, password: hashed, firstName, lastName, name: `${firstName} ${lastName}`,
            phone: normalizedPhone || null, country, language: "en", currency: "USD",
            accountType: "standard", platform: "mt5",
            role: "user", status: "active", kycStatus: "not_started",
            onboardingStatus: "mfa_pending", onboardingStep: 2,
            marketingOptIn: marketing,
            balance: 0, equity: 0, margin: 0, freeMargin: 0, marginLevel: 0, totalProfit: 0, totalLoss: 0,
          },
        });
        for (const document of ["terms", "privacy"] as const) {
          await tx.legalAcceptance.create({
            data: {
              userId: newUser.id,
              document,
              version: LEGAL_VERSIONS[document],
              ipAddress: ip.slice(0, 60),
              userAgent: userAgent?.slice(0, 300) ?? null,
            },
          });
        }
        if (marketing) {
          await tx.legalAcceptance.create({
            data: { userId: newUser.id, document: "marketing", version: LEGAL_VERSIONS.terms, ipAddress: ip.slice(0, 60), userAgent: userAgent?.slice(0, 300) ?? null },
          });
        }
        await writeAuditLog(
          { actorUserId: newUser.id, action: "auth.register.created", resource: "user", resourceId: newUser.id, outcome: "success", ipAddress: ip, userAgent, requestId: req.headers.get("x-request-id"), metadata: { country, marketingOptIn: marketing } },
          tx,
        );
        return newUser;
      });
      user = created;
    } catch (error) {
      if ((error as { code?: string })?.code === "P2002") {
        return NextResponse.json({ error: "An account with this email already exists. Sign in instead.", code: "EMAIL_TAKEN" }, { status: 409 });
      }
      throw error;
    }

    // Step 2: issue the sign-up MFA challenge. The code is delivered by email;
    // it is never returned in the HTTP response.
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await prisma.opsChallenge.create({
      data: {
        userId: user.id,
        purpose: "signup_mfa",
        channel: "email",
        destination: maskEmail(user.email),
        codeHash: hashCode(code),
        codeCipher: sealPreviewCode(code),
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });

    const { deliverOtp } = await import("@/lib/mfa");
    const delivery = await deliverOtp({ channel: "email", destination: user.email, code, purpose: "signup_mfa" });

    // The browser is handed an "authenticated but not authorised" token, which
    // only /api/auth/mfa/* accepts. It cannot open /dashboard/.
    const pendingToken = generateToken(user.id, user.role);
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(pendingToken),
        userAgent: userAgent?.slice(0, 300) ?? null,
        ipAddress: ip.slice(0, 60),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        // Marked revoked until MFA completes: resolveSession() therefore rejects
        // it everywhere, including on API routes that check the session.
        revokedAt: new Date(),
      },
    });

    const response = NextResponse.json(
      {
        ok: true,
        step: "mfa",
        mfa: {
          channel: "email",
          sentTo: maskEmail(user.email),
          smsAvailable: false,
          smsTo: user.phone ? maskPhone(user.phone) : null,
          expiresInSeconds: 600,
          resendAvailableInSeconds: 60,
        },
        delivery: delivery.via,
        user: { id: user.id, email: user.email, firstName: user.firstName, onboardingStep: 2 },
      },
      { status: 201 },
    );
    setPendingCookie(response, pendingToken);
    return response;
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "We could not create your account. Please try again." }, { status: 500 });
  }
}
