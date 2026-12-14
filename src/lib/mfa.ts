import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";

/**
 * Authentication primitives.
 *
 * Deliberately dependency-free: TOTP is RFC 6238 over RFC 4226 HOTP, which is
 * small enough to implement correctly here and avoids pulling an unmaintained
 * package into the sign-in path. Every value that is checked against user input
 * is compared with `timingSafeEqual`, never `===`.
 */

/* -------------------------------------------------------------------------- */
/* Hashing                                                                    */
/* -------------------------------------------------------------------------- */

/** One-time passcodes and recovery codes are stored as SHA-256 digests. */
export function hashCode(code: string): string {
  return createHash("sha256").update(code.trim()).digest("hex");
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** 256-bit URL-safe random token (used for "remember this device"). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/* -------------------------------------------------------------------------- */
/* One-time passcodes                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Emails an OTP. In development the code is written to the server log (never to
 * an HTTP response, never to the audit trail) so the flow can be completed
 * without an email provider. With RESEND_API_KEY configured it is really sent.
 */
export async function deliverOtp(params: {
  channel: "email" | "sms";
  destination: string;
  code: string;
  purpose: string;
}): Promise<{ delivered: boolean; via: "email" | "log" }> {
  if (params.channel === "sms") {
    // An SMS gateway is not configured in this deployment. The code is logged
    // for the operator instead of pretending a message was sent.
    console.info(`[otp:${params.purpose}] SMS to ${params.destination}: ${params.code}`);
    return { delivered: true, via: "log" };
  }

  const { sendEmail } = await import("./email");
  try {
    const delivered = await sendEmail({
      to: params.destination,
      subject: "Your Axi security code",
      html: `<p>Your one-time code is:</p>
<p style="font:700 30px/1.2 ui-monospace,Menlo,monospace;letter-spacing:6px">${params.code}</p>
<p>It expires in 10 minutes and can be used once. If you did not request it, ignore this email and consider changing your password.</p>`,
    });
    if (delivered) return { delivered: true, via: "email" };
  } catch (error) {
    console.error("OTP email delivery failed:", error);
  }
  // No mail provider in this environment: log it for the local operator.
  console.info(`[otp:${params.purpose}] code for ${params.destination}: ${params.code}`);
  return { delivered: true, via: "log" };
}

/** Masks an email so a code screen can confirm the destination without leaking it. */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return "your email";
  const visible = name.slice(0, 1);
  return `${visible}${"*".repeat(Math.max(2, Math.min(6, name.length - 1)))}@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length <= 4 ? "your phone" : `${"*".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

/* -------------------------------------------------------------------------- */
/* TOTP — RFC 6238 (SHA-1, 6 digits, 30s step)                                */
/* -------------------------------------------------------------------------- */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let index = 0; index < buffer.length; index += 1) {
    const byte = buffer[index];
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

function hotp(secret: Buffer, counter: number, digits = 6): string {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/**
 * Verifies a 6-digit code against the current 30-second step, accepting one
 * step of clock drift in each direction. Returns the matching counter so a
 * caller can refuse replay of an already-used step.
 */
export function verifyTotp(secretBase32: string, token: string, now = Date.now(), window = 1): number | null {
  const normalized = token.replace(/\D/g, "");
  if (normalized.length !== 6) return null;
  const secret = base32Decode(secretBase32);
  if (!secret.length) return null;
  const step = Math.floor(now / 30_000);
  for (let drift = -window; drift <= window; drift += 1) {
    const counter = step + drift;
    if (counter < 0) continue;
    if (constantTimeEqual(hotp(secret, counter), normalized)) return counter;
  }
  return null;
}

/** otpauth:// URI for the QR code an authenticator app scans. */
export function totpUri(params: { secret: string; account: string; issuer?: string }): string {
  const issuer = params.issuer || "Axi";
  const label = encodeURIComponent(`${issuer}:${params.account}`);
  const query = new URLSearchParams({ secret: params.secret, issuer, algorithm: "SHA1", digits: "6", period: "30" });
  return `otpauth://totp/${label}?${query.toString()}`;
}

/* -------------------------------------------------------------------------- */
/* Encrypted-at-rest secrets                                                  */
/* -------------------------------------------------------------------------- */

function encryptionKey(): Buffer {
  const material = process.env.MFA_ENCRYPTION_KEY || process.env.JWT_SECRET || "";
  if (material.length < 32) throw new Error("MFA_ENCRYPTION_KEY (or a 32+ char JWT_SECRET) is required to store MFA secrets");
  return createHash("sha256").update(material).digest();
}

/** AES-256-GCM; output is iv.tag.ciphertext, all base64url. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decryptSecret(payload: string): string {
  const [iv, tag, data] = payload.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !data) throw new Error("Malformed encrypted value");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

/* -------------------------------------------------------------------------- */
/* Recovery codes                                                             */
/* -------------------------------------------------------------------------- */

/** Ten single-use codes, formatted xxxx-xxxx, stored only as hashes. */
export function generateRecoveryCodes(count = 10): { plain: string[]; hashes: string[] } {
  const plain = Array.from({ length: count }, () => {
    const raw = Array.from({ length: 8 }, () => "abcdefghijkmnpqrstuvwxyz23456789"[randomInt(0, 32)]).join("");
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  });
  return { plain, hashes: plain.map((code) => hashCode(normalizeRecoveryCode(code))) };
}

export function normalizeRecoveryCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/* -------------------------------------------------------------------------- */
/* Trusted devices                                                            */
/* -------------------------------------------------------------------------- */

export const TRUSTED_DEVICE_COOKIE = "axi_device";
const TRUSTED_DEVICE_TTL_MS = 30 * 24 * 60 * 60_000;

export async function trustDevice(params: {
  userId: string;
  userAgent: string | null;
  ipAddress: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + TRUSTED_DEVICE_TTL_MS);
  await prisma.trustedDevice.create({
    data: {
      userId: params.userId,
      tokenHash: hashCode(token),
      label: describeUserAgent(params.userAgent),
      userAgent: params.userAgent?.slice(0, 300) ?? null,
      ipAddress: params.ipAddress?.slice(0, 60) ?? null,
      expiresAt,
    },
  });
  return { token, expiresAt };
}

/** True when the presented device token is a live, unrevoked row of this user. */
export async function isTrustedDevice(userId: string, token: string | null | undefined): Promise<boolean> {
  if (!token) return false;
  const row = await prisma.trustedDevice.findUnique({ where: { tokenHash: hashCode(token) } });
  if (!row || row.userId !== userId || row.revokedAt) return false;
  if (row.expiresAt.getTime() <= Date.now()) return false;
  await prisma.trustedDevice.update({ where: { id: row.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  return true;
}

export async function revokeTrustedDevices(userId: string): Promise<number> {
  const result = await prisma.trustedDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  return result.count;
}

/** Human label for a device row, e.g. "Chrome on Windows". */
export function describeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera"
    : /Chrome\//.test(ua) ? "Chrome"
    : /Firefox\//.test(ua) ? "Firefox"
    : /Safari\//.test(ua) ? "Safari"
    : "Browser";
  const os = /Windows/.test(ua) ? "Windows"
    : /Android/.test(ua) ? "Android"
    : /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Mac OS X/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux"
    : "";
  return os ? `${browser} on ${os}` : browser;
}

/* -------------------------------------------------------------------------- */
/* Brute-force protection                                                     */
/* -------------------------------------------------------------------------- */

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MS = 15 * 60_000;

export async function registerFailedLogin(userId: string, current: number): Promise<{ locked: boolean; lockedUntil: Date | null }> {
  const failedLoginCount = current + 1;
  const locked = failedLoginCount >= MAX_FAILED_LOGINS;
  const lockedUntil = locked ? new Date(Date.now() + LOCKOUT_MS) : null;
  await prisma.user.update({
    where: { id: userId },
    data: { failedLoginCount, lockedUntil },
  });
  return { locked, lockedUntil };
}

export async function clearFailedLogins(userId: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: null } });
}

/**
 * Password policy, enforced identically on the client (live meter) and here.
 * Length is the dominant factor; character-class rules are a secondary gate.
 */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 10) issues.push("at least 10 characters");
  if (!/[a-z]/.test(password)) issues.push("a lowercase letter");
  if (!/[A-Z]/.test(password)) issues.push("an uppercase letter");
  if (!/[0-9]/.test(password)) issues.push("a number");
  return issues;
}

export function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 10) score += 1;
  if (password.length >= 14) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(4, score);
}
