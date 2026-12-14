import type { MetadataRoute } from "next";

/**
 * Crawler rules.
 *
 * Authenticated areas and API endpoints are excluded. A crawler that follows
 * /dashboard/ only ever gets a redirect to /login/, and indexing API JSON is
 * noise at best.
 */
export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/admin/",
          "/dashboard",
          "/dashboard/",
          "/trading",
          "/trading/",
          "/settings",
          "/settings/",
          "/deposit/",
          "/withdraw/",
          "/verify/",
          "/onboarding/",
          "/wallet/",
          "/positions/",
          "/watchlist/",
        ],
      },
      { userAgent: "GPTBot", allow: "/", disallow: ["/api/", "/dashboard/", "/trading/"] },
    ],
    // Only advertised when the deployment knows its own canonical origin,
    // otherwise crawlers would be pointed at localhost.
    sitemap: base && /^https:\/\//.test(base) ? `${base}/sitemap.xml` : undefined,
  };
}
