import { createHash } from "crypto";
import type { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "axi_token";

export type SessionUser = {
  userId: string;
  role: string;
  sessionId: string;
};

/** Tokens are never stored in the clear; only a SHA-256 digest is persisted. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readToken(req: NextRequest): string | null {
  const header = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  return header || cookie || null;
}

/**
 * Resolves a request to a live server-side session.
 *
 * A signed JWT is necessary but not sufficient: the session row must exist, be
 * unrevoked and unexpired. That is what makes "log out everywhere" real instead
 * of cosmetic. Returns null for anything that cannot be proven.
 */
export async function resolveSession(req: NextRequest): Promise<SessionUser | null> {
  const token = readToken(req);
  if (!token) return null;

  // Verify signature/claims first (cheap, no DB round trip on garbage input).
  const { verifyToken } = await import("./auth");
  const decoded = verifyToken(token);
  if (!decoded) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, revokedAt: true },
  });
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (session.userId !== decoded.userId) return null;

  return { userId: session.userId, role: decoded.role, sessionId: session.id };
}

/** Revokes every live session for a user (used on password reset and "sign out all"). */
export async function revokeAllSessions(userId: string): Promise<number> {
  const result = await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

/** Housekeeping: drop sessions that expired more than `days` ago. */
export async function pruneExpiredSessions(days = 30): Promise<number> {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60_000);
  const result = await prisma.session.deleteMany({ where: { expiresAt: { lt: cutoff } } });
  return result.count;
}
