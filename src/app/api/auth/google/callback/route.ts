import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/auth";
import { SESSION_COOKIE, hashToken } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { sendWelcomeEmail } from "@/lib/email";

/**
 * Google sign-in / sign-up callback.
 *
 * This is a real OAuth 2.0 authorization-code exchange with PKCE and a signed
 * state cookie. It fails closed when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are
 * absent rather than pretending a session exists.
 *
 * Linking rules: an existing password account is never taken over by a Google
 * identity. If the Google email matches a password account, the sign-in is
 * refused and the user is told to sign in with their password and link Google
 * from account security.
 */

const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;
const STATE_COOKIE = "axi_oauth_state";

function baseUrl(req: NextRequest): string {
  return (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/+$/, "");
}

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const fail = (code: string) => NextResponse.redirect(`${baseUrl(req)}/login/?error=${code}`);

  if (!clientId || !clientSecret) {
    // Not configured: send the user back with an explicit reason.
    return fail("google_unavailable");
  }

  const params = req.nextUrl.searchParams;
  const error = params.get("error");
  if (error) return fail("google_cancelled");

  const code = params.get("code");
  const state = params.get("state") || "";
  const expectedState = req.cookies.get(STATE_COOKIE)?.value || "";
  if (!code || !state || state !== expectedState) return fail("google_state");

  const verifier = req.cookies.get(`${STATE_COOKIE}_verifier`)?.value || "";
  if (!verifier) return fail("google_state");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${baseUrl(req)}/api/auth/google/callback/`,
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) {
      console.error("Google token exchange failed:", tokenRes.status, await tokenRes.text());
      return fail("google_exchange");
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return fail("google_exchange");

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) return fail("google_profile");
    const profile = (await profileRes.json()) as {
      sub?: string; email?: string; email_verified?: boolean; given_name?: string; family_name?: string; name?: string;
    };
    if (!profile.sub || !profile.email) return fail("google_profile");

    const email = profile.email.toLowerCase();
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";

    // Already-linked identity: sign straight in.
    const linked = await prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider: "google", providerAccountId: profile.sub } },
      include: { user: true },
    });

    let userId: string;

    if (linked) {
      if (linked.user.status !== "active") return fail("account_inactive");
      userId = linked.user.id;
    } else {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing && existing.password) {
        // Refuse to take over a password account. The user must link deliberately.
        await writeAuditLog({ actorUserId: existing.id, action: "auth.oauth.link_refused", resource: "user", resourceId: existing.id, outcome: "failure", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { provider: "google" } });
        return fail("google_link_required");
      }
      if (existing && existing.status !== "active") return fail("account_inactive");

      const user = existing || await prisma.user.create({ data: {
        email,
        password: null,
        firstName: (profile.given_name || "").slice(0, 100) || null,
        lastName: (profile.family_name || "").slice(0, 100) || null,
        name: (profile.name || email).slice(0, 200),
        country: null,
        role: "user", status: "active", kycStatus: "not_started",
        balance: 0, equity: 0, margin: 0, freeMargin: 0, marginLevel: 0, totalProfit: 0, totalLoss: 0,
      } });

      await prisma.oAuthAccount.create({ data: {
        provider: "google",
        providerAccountId: profile.sub,
        email,
        emailVerified: Boolean(profile.email_verified),
        userId: user.id,
      } });

      await writeAuditLog({ actorUserId: user.id, action: existing ? "auth.oauth.linked" : "auth.oauth.registered", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { provider: "google", emailVerified: Boolean(profile.email_verified) } });

      if (!existing) {
        try { await sendWelcomeEmail({ email: user.email, firstName: user.firstName }); } catch (mailError) { console.error("Welcome email failed:", mailError); }
      }
      userId = user.id;
    }

    const token = generateToken(userId, linked?.user.role || "user");
    await prisma.session.create({ data: {
      userId,
      tokenHash: hashToken(token),
      userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
      ipAddress: ip.slice(0, 60),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    } });
    await prisma.user.update({ where: { id: userId }, data: { lastLogin: new Date() } });

    const response = NextResponse.redirect(`${baseUrl(req)}/dashboard/`);
    response.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: Math.floor(SESSION_TTL_MS / 1000), path: "/" });
    response.cookies.delete(STATE_COOKIE);
    response.cookies.delete(`${STATE_COOKIE}_verifier`);
    return response;
  } catch (err) {
    console.error("Google callback error:", err);
    return fail("google_failed");
  }
}
