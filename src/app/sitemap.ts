import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { ARTICLES } from "@/lib/articles";
import { marketRoutes } from "@/lib/markets-catalogue";

/**
 * XML sitemap, generated from the same lists the navigation reads.
 *
 * Client-only routes (/dashboard, /deposit, …) are deliberately absent: they
 * redirect an anonymous crawler and have no content to index. Anything that
 * requires a session is not a public page.
 */
const PUBLIC_PATHS: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/trade/", priority: 0.9, changeFrequency: "weekly" },
  { path: "/trade/markets/", priority: 0.9, changeFrequency: "daily" },
  { path: "/markets/", priority: 0.8, changeFrequency: "daily" },
  { path: "/pricing/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/trading-accounts/", priority: 0.8, changeFrequency: "monthly" },
  { path: "/demo-account/", priority: 0.8, changeFrequency: "monthly" },
  { path: "/funded-trader-program/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/trading-platforms/", priority: 0.8, changeFrequency: "monthly" },
  { path: "/trading-platforms/mcp/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/platforms/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/mt4-webtrader/", priority: 0.5, changeFrequency: "monthly" },
  { path: "/mt5-webtrader/", priority: 0.5, changeFrequency: "monthly" },
  { path: "/copy-trading/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/trading-tools/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/trading-tools/calculators/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/trading-tools/holidays/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/funding/", priority: 0.8, changeFrequency: "monthly" },
  { path: "/learn/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/blog/", priority: 0.8, changeFrequency: "weekly" },
  { path: "/getting-started/", priority: 0.7, changeFrequency: "monthly" },
  { path: "/helpcenter/", priority: 0.6, changeFrequency: "weekly" },
  { path: "/about/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/company/sponsorship/", priority: 0.5, changeFrequency: "yearly" },
  { path: "/partnerships/", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact/", priority: 0.5, changeFrequency: "yearly" },
  { path: "/legal/", priority: 0.6, changeFrequency: "yearly" },
  { path: "/tour/", priority: 0.4, changeFrequency: "monthly" },
  { path: "/login/", priority: 0.5, changeFrequency: "yearly" },
  { path: "/register/", priority: 0.9, changeFrequency: "yearly" },
];

/**
 * Canonical origin for absolute URLs.
 *
 * A configured https origin wins; otherwise the request's own origin is used so
 * a preview or a newly provisioned deployment still emits URLs that resolve to
 * itself rather than to localhost.
 */
function canonicalOrigin(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  if (/^https:\/\//.test(configured)) return configured;
  const host = headers().get("x-forwarded-host") || headers().get("host") || "";
  const proto = headers().get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : configured;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = canonicalOrigin();
  const url = (path: string) => `${base}${path}`;

  const pages: MetadataRoute.Sitemap = PUBLIC_PATHS.map((entry) => ({
    url: url(entry.path),
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  const markets: MetadataRoute.Sitemap = marketRoutes().map((route) => ({
    url: url(route.path),
    changeFrequency: "daily",
    priority: 0.6,
  }));

  const articles: MetadataRoute.Sitemap = ARTICLES.map((article) => ({
    url: url(`/blog/${article.slug}/`),
    changeFrequency: "yearly",
    priority: 0.5,
  }));

  return [...pages, ...markets, ...articles];
}
