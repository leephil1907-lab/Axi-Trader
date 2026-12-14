import type { NextResponse } from "next/server";
import { SESSION_COOKIE } from "./session";

/**
 * Session cookie policy.
 *
 * - httpOnly: never readable from JavaScript, so XSS cannot exfiltrate it.
 * - sameSite=lax: a top-level navigation (email link) still carries it, but
 *   cross-site POSTs do not, which blocks CSRF on every state-changing route.
 * - secure in production only: a local preview runs on plain http, and a Secure
 *   cookie there would never be stored, making sign-in silently fail.
 */
export function setSessionCookie(response: NextResponse, token: string, expiresAt: Date): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/** The same cookie name the pre-MFA flow used, so nothing is orphaned. */
export const PENDING_COOKIE = "axi_pending";

/**
 * Between step 1 (credentials accepted) and step 2 (MFA confirmed) the user is
 * authenticated but not yet authorised. Their JWT is parked in this short-lived
 * httpOnly cookie and is *not* the session cookie, so the middleware does not
 * treat the browser as signed in. It is single-use: confirming the code deletes
 * it and issues the real session.
 */
export function setPendingCookie(response: NextResponse, token: string): void {
  response.cookies.set(PENDING_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60,
  });
}

export function clearPendingCookie(response: NextResponse): void {
  response.cookies.set(PENDING_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}
