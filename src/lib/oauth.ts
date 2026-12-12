import { createHash, randomBytes } from "crypto";

/**
 * PKCE helpers for the Google OAuth flow.
 *
 * Kept in a library module because a Next.js route file may only export the
 * HTTP method handlers. Lives beside the route so the pair is generated once.
 */
export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString("base64url").slice(0, 64);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function googleConfigured(): boolean {
  return Boolean((process.env.GOOGLE_CLIENT_ID || "").trim() && (process.env.GOOGLE_CLIENT_SECRET || "").trim());
}
