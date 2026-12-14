import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { hashToken, SESSION_COOKIE } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { rateLimit } from "@/lib/rate-limit";
import { sendPasswordChangedEmail } from "@/lib/email";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Account security for the signed-in client.
 *
 * GET   lists the sessions this account actually has, marking the current one.
 * PATCH changes the password after verifying the current one, then revokes every
 *       other session — a password change that leaves old sessions alive is not a
 *       password change.
 * POST  revokes a named session, or every session except the current one.
 *
 * Password hashes and raw tokens are never returned. Only a shortened
 * fingerprint of the token hash identifies a session in the UI.
 */

function fingerprint(tokenHash: string): string {
  return tokenHash.slice(0, 12);
}

export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const currentToken = req.cookies.get(SESSION_COOKIE)?.value || "";
  const currentHash = currentToken ? hashToken(currentToken) : "";

  const [sessions, google, user, mfaMethods, devices] = await Promise.all([
    prisma.session.findMany({
      where: { userId: account.id, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { id: true, tokenHash: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true },
    }),
    prisma.oAuthAccount.findMany({ where: { userId: account.id }, select: { provider: true, email: true, emailVerified: true, createdAt: true } }),
    prisma.user.findUnique({ where: { id: account.id }, select: { password: true, lastLogin: true, kycStatus: true, mfaEnabled: true } }),
    prisma.mfaMethod.findMany({ where: { userId: account.id }, orderBy: { createdAt: "asc" }, select: { id: true, type: true, label: true, destination: true, confirmedAt: true, lastUsedAt: true, createdAt: true } }),
    prisma.trustedDevice.findMany({ where: { userId: account.id, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: "desc" }, select: { id: true, label: true, userAgent: true, ipAddress: true, lastSeenAt: true, expiresAt: true } }),
  ]);

  return NextResponse.json({
    hasPassword: Boolean(user?.password),
    lastLogin: user?.lastLogin ?? null,
    kycStatus: user?.kycStatus ?? "not_started",
    linkedProviders: google,
    // A second factor is only listed once confirmed; unconfirmed enrolments never
    // count as protection.
    mfa: {
      enabled: Boolean(user?.mfaEnabled),
      methods: mfaMethods
        .filter((method: Row) => method.confirmedAt)
        .map((method: Row) => ({
          id: method.id,
          type: method.type,
          label: method.label,
          destination: method.destination,
          lastUsedAt: method.lastUsedAt,
          createdAt: method.createdAt,
        })),
    },
    // "Remember this device" grants are surfaced individually so they can be
    // revoked without changing the password.
    trustedDevices: devices.map((row: Row) => ({
      id: row.id,
      label: row.label,
      userAgent: row.userAgent,
      ipAddress: row.ipAddress,
      lastSeenAt: row.lastSeenAt,
      expiresAt: row.expiresAt,
    })),
    sessions: sessions.map((row: Row) => ({
      id: row.id,
      fingerprint: fingerprint(row.tokenHash),
      userAgent: row.userAgent,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      current: Boolean(currentHash) && row.tokenHash === currentHash,
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const rl = await rateLimit("security-password", account.id, 5, 15 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  const user = await prisma.user.findUnique({ where: { id: account.id }, select: { id: true, email: true, firstName: true, password: true } });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // A Google-only account has no password to verify: it must set one through the
  // password-reset flow rather than bypassing the current-password check here.
  if (!user.password) {
    return NextResponse.json({ error: "This account signs in with Google. Use 'Forgot password' to set a password first." }, { status: 409 });
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return NextResponse.json({ error: "New password must be 8-128 characters" }, { status: 400 });
  }
  if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
    return NextResponse.json({ error: "Use uppercase, lowercase, a number and a symbol" }, { status: 400 });
  }
  const valid = await verifyPassword(currentPassword, user.password);
  if (!valid) {
    await writeAuditLog({ actorUserId: user.id, action: "security.password_change", resource: "user", resourceId: user.id, outcome: "failure", ipAddress: ip, userAgent: req.headers.get("user-agent"), requestId: req.headers.get("x-request-id"), metadata: { reason: "current password incorrect" } });
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
  }

  const currentToken = req.cookies.get(SESSION_COOKIE)?.value || "";
  const hashed = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { password: hashed } }),
    // Every other session dies with the old password.
    prisma.session.deleteMany({ where: { userId: user.id, ...(currentToken ? { tokenHash: { not: hashToken(currentToken) } } : {}) } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    // Remembered devices are tied to the old credential; a password change
    // invalidates them too, so a stolen device token cannot outlive the reset.
    prisma.trustedDevice.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);

  await writeAuditLog({ actorUserId: user.id, action: "security.password_change", resource: "user", resourceId: user.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"), requestId: req.headers.get("x-request-id") });

  try { await sendPasswordChangedEmail({ email: user.email, firstName: user.firstName }); } catch (error) { console.error("Password-changed email failed:", error); }

  return NextResponse.json({ ok: true, message: "Password changed. All other sessions were signed out." });
}

export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "unknown";
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  const currentToken = req.cookies.get(SESSION_COOKIE)?.value || "";
  const currentHash = currentToken ? hashToken(currentToken) : "";

  if (body.action === "revoke_others") {
    const result = await prisma.session.deleteMany({ where: { userId: account.id, tokenHash: { not: currentHash } } });
    await writeAuditLog({ actorUserId: account.id, action: "security.sessions_revoked", resource: "session", resourceId: account.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { revoked: result.count } });
    return NextResponse.json({ ok: true, revoked: result.count });
  }

  if (body.action === "revoke_device" && typeof body.deviceId === "string") {
    const device = await prisma.trustedDevice.findFirst({ where: { id: body.deviceId, userId: account.id } });
    if (!device) return NextResponse.json({ error: "Device not found" }, { status: 404 });
    await prisma.trustedDevice.update({ where: { id: device.id }, data: { revokedAt: new Date() } });
    await writeAuditLog({ actorUserId: account.id, action: "security.device_revoked", resource: "trusted_device", resourceId: device.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent") });
    return NextResponse.json({ ok: true, message: "That device will need a verification code the next time it signs in." });
  }

  if (body.action === "revoke_all_devices") {
    const result = await prisma.trustedDevice.updateMany({ where: { userId: account.id, revokedAt: null }, data: { revokedAt: new Date() } });
    await writeAuditLog({ actorUserId: account.id, action: "security.devices_revoked", resource: "trusted_device", resourceId: account.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent"), metadata: { revoked: result.count } });
    return NextResponse.json({ ok: true, revoked: result.count, message: "All remembered devices were forgotten. Each will need a code next time." });
  }

  if (body.action === "revoke" && typeof body.sessionId === "string") {
    // Scoped by userId: one account can never revoke another account's session.
    const session = await prisma.session.findFirst({ where: { id: body.sessionId, userId: account.id } });
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    if (currentHash && session.tokenHash === currentHash) {
      return NextResponse.json({ error: "That is your current session. Use Log out instead." }, { status: 400 });
    }
    await prisma.session.delete({ where: { id: session.id } });
    await writeAuditLog({ actorUserId: account.id, action: "security.session_revoked", resource: "session", resourceId: session.id, outcome: "success", ipAddress: ip, userAgent: req.headers.get("user-agent") });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
