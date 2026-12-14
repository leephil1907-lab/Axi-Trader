import { createHmac, timingSafeEqual } from "crypto";

/**
 * Signed, short-lived ticket that carries the *state* of a password reset between
 * the three steps (emailed code → second factor → new password).
 *
 * Why a cookie and not just the reset row: the row proves the emailed code was
 * right, but a code is single-use and a row says nothing about which step this
 * browser reached. The ticket is an HMAC over the reset row id, the user id, the
 * step reached and an expiry, keyed with JWT_SECRET. Every request also re-reads
 * the row, so deleting or expiring it kills the ticket too.
 */
const TTL_MS = 10 * 60_000;

export type ResetStage = "code_ok" | "mfa_ok";

export type ResetTicket = {
  tokenId: string;
  userId: string;
  stage: ResetStage;
  expiresAt: number;
};

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters");
  return value;
}

function signature(body: string): string {
  return createHmac("sha256", secret()).update(`pwd-reset:${body}`).digest("base64url");
}

/** Returns the raw cookie value: base64url(payload).hmac */
export function issueResetTicket(ticket: { tokenId: string; userId: string; stage: ResetStage }): { value: string; expiresAt: number } {
  const expiresAt = Date.now() + TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ t: ticket.tokenId, u: ticket.userId, s: ticket.stage, e: expiresAt }),
    "utf8",
  ).toString("base64url");
  return { value: `${payload}.${signature(payload)}`, expiresAt };
}

export function readResetTicket(raw: string | null | undefined): ResetTicket | null {
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(signature(payload), "utf8");
  const given = Buffer.from(sig, "utf8");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      t?: string; u?: string; s?: string; e?: number;
    };
    if (!decoded.t || !decoded.u || (decoded.s !== "code_ok" && decoded.s !== "mfa_ok")) return null;
    if (!decoded.e || decoded.e <= Date.now()) return null;
    return { tokenId: decoded.t, userId: decoded.u, stage: decoded.s, expiresAt: decoded.e };
  } catch {
    return null;
  }
}

/** HttpOnly + SameSite=Lax, matching the session cookie's hardening. */
export const RESET_TICKET_COOKIE = "axi_reset";

export function resetTicketCookieOptions(expiresAt: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: new Date(expiresAt),
  };
}
