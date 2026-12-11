import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, hashToken, readToken } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Revokes the caller's session server-side, then clears the cookie.
 * Accepts ?all=1 to revoke every session for the account ("sign out everywhere").
 */
export async function POST(req: NextRequest) {
  const token = readToken(req);
  const revokeAll = req.nextUrl.searchParams.get("all") === "1";
  let userId: string | null = null;

  if (token) {
    const digest = hashToken(token);
    const session = await prisma.session.findUnique({ where: { tokenHash: digest }, select: { id: true, userId: true } });
    if (session) {
      userId = session.userId;
      if (revokeAll) {
        await prisma.session.updateMany({ where: { userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      } else {
        await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
      }
      await writeAuditLog({
        actorUserId: session.userId,
        action: revokeAll ? "auth.logout.all" : "auth.logout",
        resource: "session",
        resourceId: session.id,
        ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
        userAgent: req.headers.get("user-agent"),
        requestId: req.headers.get("x-request-id"),
      });
    }
  }

  const response = NextResponse.json({ success: true, revokedAll: revokeAll, hadSession: Boolean(userId) });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
