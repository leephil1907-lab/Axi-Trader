import { encryptSecret, decryptSecret } from "./mfa";

/**
 * Preview-only OTP echo.
 *
 * Automated preview checks need to finish a sign-up whose code is normally
 * emailed. When — and only when — AUTH_PREVIEW_CODES=1, the delivered code is
 * stored encrypted next to its hash and the *same pending browser* can read it
 * back. The flag is opt-in and lives in a git-ignored .env.local, so a real
 * deployment never sets it; without it, codes exist only as SHA-256 hashes and
 * the endpoint answers 404.
 */
export function previewCodesEnabled(): boolean {
  return process.env.AUTH_PREVIEW_CODES === "1";
}

export function sealPreviewCode(code: string): string | null {
  if (!previewCodesEnabled()) return null;
  try { return encryptSecret(code); } catch { return null; }
}

export function readPreviewCode(cipher: string | null | undefined): string | null {
  if (!previewCodesEnabled() || !cipher) return null;
  try { return decryptSecret(cipher); } catch { return null; }
}
