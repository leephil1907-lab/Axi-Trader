import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/session";
import { PENDING_COOKIE } from "@/lib/auth-cookies";
import { readPreviewCode } from "@/lib/otp-preview";

/**
 * Returns the pending one-time code to the browser that requested it.
 *
 * Two gates, both required: AUTH_PREVIEW_CODES must be "1" (a git-ignored,
 * local-only switch), and the caller must already hold the httpOnly pending
 * cookie issued after its own correct password. Without the flag this answers
 * 404 as if it did not exist, so a real deployment stores only the SHA-256 hash.
 */
export async function GET(req: NextRequest) {
  const pendingToken = req.cookies.get(PENDING_COOKIE)?.value;
  // A browser with no pending sign-in gets nothing — not even confirmation that
  // the preview switch is on.
  if (!pendingToken) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (process.env.AUTH_PREVIEW_CODES !== "1") return NextResponse.json({ error: "Not found" }, { status: 404 });

  const session = await prisma.session.findUnique({ where: { tokenHash: hashToken(pendingToken) } });
  if (!session?.userId) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const challenge = await prisma.opsChallenge.findFirst({
    where: { userId: session.userId, consumedAt: null, purpose: { in: ["signup_mfa", "login_mfa"] } },
    orderBy: { createdAt: "desc" },
  });
  const code = readPreviewCode(challenge?.codeCipher);
  if (!code) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ code, channel: challenge?.channel, note: "Preview-only. Remove AUTH_PREVIEW_CODES to disable." });
}
