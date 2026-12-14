import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = [
  "/dashboard", "/trading", "/deposit", "/withdraw", "/wallet", "/settings",
  "/verify", "/accounts", "/positions", "/watchlist", "/onboarding",
];
const adminRoutes = ["/admin"];

function base64UrlDecode(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function verifyToken(token: string): Promise<{ userId: string; role: string } | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) return null;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret) as unknown as BufferSource,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlDecode(parts[2]) as unknown as BufferSource,
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`) as unknown as BufferSource,
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as {
      userId?: string;
      role?: string;
      exp?: number;
    };
    if (!payload.userId || !payload.role || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
}

/**
 * Same-origin requests must always be allowed: the browser sends an Origin
 * header that matches the host it is already talking to. Cross-origin callers
 * are only allowed when explicitly configured.
 *
 * Previously this compared Origin against NEXT_PUBLIC_APP_URL only, so any
 * deployment served on a different host (preview URL, custom domain, port)
 * failed every JSON preflight with 403 and no form could submit.
 */
function allowedOrigin(request: NextRequest): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;

  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return null;
  }

  // Same host = same origin. Comparing host (not nextUrl.origin) also works
  // behind proxies, preview hosts and dev servers that bind several names.
  const host = request.headers.get("host");
  if (host && parsed.host === host) return origin;
  if (parsed.origin === request.nextUrl.origin) return origin;

  const configured = new Set<string>();
  for (const value of [process.env.NEXT_PUBLIC_APP_URL, process.env.APP_ALLOWED_ORIGINS]) {
    for (const entry of (value || "").split(",")) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try { configured.add(new URL(trimmed).origin); } catch { /* ignore malformed */ }
    }
  }
  return configured.has(parsed.origin) ? origin : null;
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Request-ID",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  // Match on a path SEGMENT boundary, not a bare prefix. A plain startsWith made
  // /trading-tools and /trading-accounts — both public marketing pages — require a
  // login, because they begin with the string "/trading".
  const onSegment = (route: string) => pathname === route || pathname.startsWith(`${route}/`);
  const isProtected = protectedRoutes.some(onSegment);
  const isAdmin = adminRoutes.some(onSegment);
  const origin = allowedOrigin(request);

  if (isApi && request.method === "OPTIONS") {
    if (!origin) return new NextResponse(null, { status: 403 });
    return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
  }

  const token =
    request.cookies.get("axi_token")?.value ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  // Signature/expiry check only. Session revocation and account status are
  // enforced server-side in every route via getAccountUser().
  const decoded = token ? await verifyToken(token) : null;

  if ((isProtected || isAdmin) && !decoded) {
    const loginUrl = new URL("/login/", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }
  if (isAdmin && decoded && decoded.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard/", request.url));
  }
  if (decoded && (pathname === "/login/" || pathname === "/register/")) {
    return NextResponse.redirect(new URL("/dashboard/", request.url));
  }

  const response = NextResponse.next();
  if (isAdmin) response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (isApi) {
    if (origin) for (const [key, value] of Object.entries(corsHeaders(origin))) response.headers.set(key, value);
    response.headers.set("Cache-Control", "no-store");
  }
  response.headers.set("X-Request-ID", request.headers.get("x-request-id") || crypto.randomUUID());
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
