import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readPreviewCode } from "@/lib/otp-preview";
import { readResetTicket, RESET_TICKET_COOKIE } from "@/lib/password-reset-ticket";

/**
 * Preview-only: returns the *step-up* code for a password reset.
 *
 * Same two gates as the sign-in echo — AUTH_PREVIEW_CODES must be "1" and the
 * caller must hold the httpOnly reset ticket issued to this browser after it
 * entered its own emailed code. The original reset code is never returned here;
 * only the second factor, so the preview can exercise the MFA gate too.
 */
export async function GET(req: NextRequest) {
  const ticket = readResetTicket(req.cookies.get(RESET_TICKET_COOKIE)?.value);
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (process.env.AUTH_PREVIEW_CODES !== "1") return NextResponse.json({ error: "Not found" }, { status: 404 });

  const challenge = await prisma.opsChallenge.findFirst({
    where: { userId: ticket.userId, purpose: "reset_mfa", consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const code = readPreviewCode(challenge?.codeCipher);
  if (!code) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ code, channel: challenge?.channel, note: "Preview-only. Remove AUTH_PREVIEW_CODES to disable." });
}
