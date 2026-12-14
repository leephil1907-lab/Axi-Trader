import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";

export const dynamic = "force-dynamic";

/**
 * Status of every screen for the visual tour (/tour/).
 *
 * Each entry is checked against the running deployment with the caller's own
 * cookie, so the tour reports what *this* visitor would see: 200 for reachable
 * screens, 307 for screens that correctly demand a sign-in or operator role.
 * Nothing here is hard-coded.
 */
const ROUTES: Array<{ path: string; access: "public" | "client" | "operator" }> = [
  { path: "/", access: "public" },
  { path: "/markets/", access: "public" },
  { path: "/pricing/", access: "public" },
  { path: "/platforms/", access: "public" },
  { path: "/trading-accounts/", access: "public" },
  { path: "/copy-trading/", access: "public" },
  { path: "/trading-tools/", access: "public" },
  { path: "/trading-tools/calculators/", access: "public" },
  { path: "/trading-tools/holidays/", access: "public" },
  { path: "/learn/", access: "public" },
  { path: "/blog/", access: "public" },
  { path: "/partnerships/", access: "public" },
  { path: "/about/", access: "public" },
  { path: "/getting-started/", access: "public" },
  { path: "/help/", access: "public" },
  { path: "/helpcenter/", access: "public" },
  { path: "/contact/", access: "public" },
  { path: "/legal/", access: "public" },
  { path: "/funding/", access: "public" },
  { path: "/mt4-webtrader/", access: "public" },
  { path: "/mt5-webtrader/", access: "public" },
  { path: "/register/", access: "public" },
  { path: "/login/", access: "public" },
  { path: "/forgot-password/", access: "public" },
  { path: "/reset-password/", access: "public" },
  { path: "/dashboard/", access: "client" },
  { path: "/trading/", access: "client" },
  { path: "/positions/", access: "client" },
  { path: "/wallet/", access: "client" },
  { path: "/deposit/", access: "client" },
  { path: "/withdraw/", access: "client" },
  { path: "/accounts/", access: "client" },
  { path: "/settings/", access: "client" },
  { path: "/verify/", access: "client" },
  { path: "/watchlist/", access: "client" },
  { path: "/dashboard/security/", access: "client" },
  { path: "/admin/", access: "operator" },
  { path: "/admin/funding/", access: "operator" },
  { path: "/admin/integrations/", access: "operator" },
  { path: "/admin/deposit-details/", access: "operator" },
];

export async function GET(req: NextRequest) {
  const user = await getAccountUser(req);
  const origin = req.nextUrl.origin;

  const results = await Promise.all(
    ROUTES.map(async (route) => {
      const startedAt = Date.now();
      try {
        const res = await fetch(new URL(route.path, origin), {
          redirect: "manual",
          headers: {
            cookie: req.headers.get("cookie") || "",
            "x-tour-probe": "1",
          },
          cache: "no-store",
        });
        const location = res.headers.get("location");
        return {
          ...route,
          status: res.status,
          redirectedTo: res.status >= 300 && res.status < 400 && location ? new URL(location, origin).pathname : null,
          ms: Date.now() - startedAt,
        };
      } catch {
        return { ...route, status: 0, redirectedTo: null, ms: Date.now() - startedAt };
      }
    }),
  );

  return NextResponse.json({
    viewer: user ? { id: user.id, role: user.role } : null,
    routes: results,
    checkedAt: new Date().toISOString(),
  });
}
