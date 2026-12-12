import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { pkcePair, googleConfigured } from "@/lib/oauth";

const STATE_COOKIE = "axi_oauth_state";

/** Begins the Google authorization-code flow with PKCE. Fails closed if unset. */
export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const base = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/+$/, "");
  if (!clientId || !googleConfigured()) {
    return NextResponse.redirect(`${base}/login/?error=google_unavailable`);
  }

  const state = randomBytes(24).toString("hex");
  const { verifier, challenge } = pkcePair();
  const redirectUri = `${base}/api/auth/google/callback/`;

  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", clientId);
  authorize.searchParams.set("redirect_uri", redirectUri);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");
  authorize.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authorize.toString());
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure, sameSite: "lax", maxAge: 600, path: "/" });
  response.cookies.set(`${STATE_COOKIE}_verifier`, verifier, { httpOnly: true, secure, sameSite: "lax", maxAge: 600, path: "/" });
  return response;
}
