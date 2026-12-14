"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert,
  LayoutGrid, Loader2, LogIn, MonitorSmartphone, RefreshCw, ShieldCheck, Sparkles, Store,
} from "lucide-react";
import { AxiMark, PublicPage } from "@/components/SiteChrome";
import { apiFetch } from "@/lib/client-auth";

export const dynamic = "force-dynamic";

type Access = "public" | "client" | "operator";
type Probe = { path: string; access: Access; status: number; redirectedTo: string | null; ms: number };
type StatusResponse = { viewer: { id: string; role: string } | null; routes: Probe[]; checkedAt: string };

type Chapter = {
  id: string;
  title: string;
  blurb: string;
  accent: string;
  screens: Array<{ path: string; name: string; note: string; access: Access }>;
};

/**
 * The full site, chaptered the way a visitor moves through it: discover →
 * compare → open an account → fund → trade → administer. Every screen below is
 * live — the cards are real links, and each one is status-checked against this
 * deployment when the page loads.
 */
const CHAPTERS: Chapter[] = [
  {
    id: "discover",
    title: "Discover",
    blurb: "First impressions: the hero, live price strip, product families and trust signals.",
    accent: "#e4002e",
    screens: [
      { path: "/", name: "Home", note: "Hero film, market strip, product grid, platform story.", access: "public" },
      { path: "/trade/", name: "Trade overview", note: "The trade hub: account tiers, six asset classes, execution status.", access: "public" },
      { path: "/trade/markets/", name: "Markets index", note: "Every priced instrument, grouped by class.", access: "public" },
      { path: "/trade/markets/forex/", name: "Forex markets", note: "Category page with the live strip and all pairs.", access: "public" },
      { path: "/trade/markets/forex/eurusd/", name: "Instrument page", note: "Live quote, session hours, what moves it — one per instrument.", access: "public" },
      { path: "/markets/", name: "Market screener", note: "Searchable, filterable quotes with a watchlist.", access: "public" },
      { path: "/pricing/", name: "Pricing", note: "Spreads and commissions, published honestly.", access: "public" },
      { path: "/trading-platforms/", name: "Platforms", note: "App, MT4, MT5 and copy trading with real connection state.", access: "public" },
      { path: "/trading-platforms/mcp/", name: "MCP integration", note: "AI integration explained with its scopes and limits.", access: "public" },
      { path: "/demo-account/", name: "Demo account", note: "A read-only tour, not a fill-manufacturing simulator.", access: "public" },
    ],
  },
  {
    id: "decide",
    title: "Decide",
    blurb: "Compare accounts, explore copy trading, run the tools before committing money.",
    accent: "#36495b",
    screens: [
      { path: "/trading-accounts/", name: "Account types", note: "Standard vs Pro, with the real requirements.", access: "public" },
      { path: "/copy-trading/", name: "Copy trading", note: "Real strategy feed or an honest empty state.", access: "public" },
      { path: "/funded-trader-program/", name: "Funded trader program", note: "Five stages, no invented statistics.", access: "public" },
      { path: "/trading-tools/", name: "Trading tools", note: "Calculators, session clock and holiday calendar.", access: "public" },
      { path: "/trading-tools/calculators/", name: "Position calculators", note: "Margin, pip value and profit maths.", access: "public" },
      { path: "/trading-tools/holidays/", name: "Market holidays", note: "Exchange-timezone aware closures.", access: "public" },
    ],
  },
  {
    id: "learn",
    title: "Learn & trust",
    blurb: "Education, editorial, partnerships and the pages that carry the brand's credibility.",
    accent: "#0f9d58",
    screens: [
      { path: "/learn/", name: "Learn", note: "Trading education tracks for every level.", access: "public" },
      { path: "/blog/", name: "Blog", note: "Eight articles on mechanics, platform behaviour and risk.", access: "public" },
      { path: "/blog/understanding-leverage-and-margin/", name: "Article page", note: "Long-form article route with related reading.", access: "public" },
      { path: "/partnerships/", name: "Partnerships", note: "Introducing broker and affiliate programmes.", access: "public" },
      { path: "/company/sponsorship/", name: "Sponsorship", note: "What a sponsorship is, and what it is not.", access: "public" },
      { path: "/about/", name: "About", note: "The company story and the people behind it.", access: "public" },
      { path: "/getting-started/", name: "Getting started", note: "The five steps from sign-up to first trade.", access: "public" },
    ],
  },
  {
    id: "support",
    title: "Support & funding info",
    blurb: "Help centre, human contact, legal documentation and the regional funding guides.",
    accent: "#b97b12",
    screens: [
      { path: "/helpcenter/", name: "Help centre", note: "Answers, guides and the support entry points.", access: "public" },
      { path: "/help/", name: "Support", note: "Live assistant and contact channels.", access: "public" },
      { path: "/contact/", name: "Contact", note: "Reach the team.", access: "public" },
      { path: "/legal/", name: "Legal", note: "Terms, policies and risk disclosures.", access: "public" },
      { path: "/funding/", name: "Funding regions", note: "Deposit and withdrawal methods by region.", access: "public" },
      { path: "/mt4-webtrader/", name: "MT4 web trader", note: "Browser terminal (configured server required).", access: "public" },
      { path: "/mt5-webtrader/", name: "MT5 web trader", note: "Browser terminal (configured server required).", access: "public" },
    ],
  },
  {
    id: "access",
    title: "Open an account",
    blurb: "Registration, sign-in and recovery — the same screens a real client meets first.",
    accent: "#bec4d6",
    screens: [
      { path: "/register/", name: "Register — step 1", note: "Country-aware split-screen sign-up: email, strength-checked password, phone, consent.", access: "public" },
      { path: "/register/", name: "Register — step 2 (MFA)", note: "A six-digit code must be confirmed before any session exists. Resend timer, SMS alternative.", access: "public" },
      { path: "/login/", name: "Sign in", note: "Password, then a second factor. Remember-this-device, lockout after five failures.", access: "public" },
      { path: "/forgot-password/", name: "Forgot password", note: "Emailed single-use code. The response is identical for unknown addresses, so the page cannot enumerate accounts.", access: "public" },
      { path: "/reset-password/", name: "Reset password — 3 gates", note: "Email code, then a second factor (authenticator, backup or step-up code), then the new password. Every session and trusted device is revoked.", access: "public" },
      { path: "/onboarding/", name: "Onboarding — steps 3 & 4", note: "Profile, suitability quiz, ID upload or explicit verify-later.", access: "client" },
    ],
  },
  {
    id: "trade",
    title: "The client workspace",
    blurb: "Signed in: balances, charting, positions, watchlists, funding and security.",
    accent: "#282424",
    screens: [
      { path: "/dashboard/", name: "Dashboard", note: "Equity, open positions and account status at a glance.", access: "client" },
      { path: "/trading/", name: "Trade", note: "Chart, order ticket and pre-flight checks.", access: "client" },
      { path: "/positions/", name: "Positions", note: "Open and closed trades with live P&L.", access: "client" },
      { path: "/watchlist/", name: "Watchlist", note: "Account-level, follows the user across devices.", access: "client" },
      { path: "/wallet/", name: "Wallet", note: "Balances and the transaction ledger.", access: "client" },
      { path: "/deposit/", name: "Deposit", note: "Real methods only; requests land pending.", access: "client" },
      { path: "/withdraw/", name: "Withdraw", note: "Capped by balance minus committed payouts.", access: "client" },
      { path: "/accounts/", name: "Accounts", note: "Account details and trading platform links.", access: "client" },
      { path: "/verify/", name: "Verification", note: "KYC uploads stored in the database.", access: "client" },
      { path: "/settings/", name: "Settings", note: "Profile, currency and preferences.", access: "client" },
      { path: "/dashboard/security/", name: "Security", note: "Sessions, password change, revocation.", access: "client" },
    ],
  },
  {
    id: "operate",
    title: "The operator console",
    blurb: "Admin only: approve funding, review KYC, manage methods and integrations.",
    accent: "#6b21a8",
    screens: [
      { path: "/admin/", name: "Operator home", note: "Overview, users, transactions, KYC, promotions.", access: "operator" },
      { path: "/admin/funding/", name: "Funding methods", note: "Configure what clients can use and see.", access: "operator" },
      { path: "/admin/deposit-details/", name: "Detail requests", note: "Issue expiring receiving details per request.", access: "operator" },
      { path: "/admin/integrations/", name: "Integrations", note: "Stripe, email, alerts and OAuth health.", access: "operator" },
    ],
  },
];

function statusTone(status: number, access: Access) {
  if (status === 0) return { label: "Unreachable", className: "bg-red-50 text-red-700" };
  if (status === 200) return { label: access === "public" ? "Live" : "Accessible", className: "bg-emerald-50 text-emerald-700" };
  if (status === 307 || status === 308 || status === 302) return { label: "Sign-in required", className: "bg-amber-50 text-amber-700" };
  if (status === 404) return { label: "Not found", className: "bg-red-50 text-red-700" };
  return { label: `HTTP ${status}`, className: "bg-red-50 text-red-700" };
}

export default function TourPage() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/preview/route-status/");
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Status probe failed");
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status probe failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const probes = useMemo(() => new Map((data?.routes || []).map((route) => [route.path, route])), [data]);
  const totals = useMemo(() => {
    const routes = data?.routes || [];
    const ok = routes.filter((r) => r.status === 200).length;
    const guarded = routes.filter((r) => r.status >= 300 && r.status < 400).length;
    const broken = routes.filter((r) => !(r.status === 200 || (r.status >= 300 && r.status < 400))).length;
    return { total: routes.length, ok, guarded, broken };
  }, [data]);

  const viewer = data?.viewer;
  const isOperator = viewer?.role === "admin";

  return (
    <PublicPage active="Tour">
      <section className="relative overflow-hidden border-b border-[#eef0f1] bg-[#131315] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#e4002e]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-[#36495b]/40 blur-3xl" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.2em] text-white/60">
            <Sparkles className="h-3.5 w-3.5 text-[#ff3745]" /> Visual tour · live status
          </div>
          <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.05] tracking-[-0.03em] sm:text-5xl">
            The whole site, start to finish.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-white/70">
            Seven chapters, forty screens, in the order a client meets them. Every card is a real link, and every status
            below is checked against this running deployment right now — nothing here is a mock.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md bg-[#e4002e] px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#b20024]">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Re-check all screens
            </button>
            {viewer ? (
              <span className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-3 text-[11px] font-semibold text-white/80">
                <BadgeCheck className="h-4 w-4 text-emerald-400" /> Signed in as {viewer.role === "admin" ? "operator" : "client"}
              </span>
            ) : (
              <Link href="/login/?redirect=/tour/" className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-3 text-[11px] font-semibold text-white/80 hover:border-white/40">
                <LogIn className="h-4 w-4" /> Sign in to unlock the client workspace
              </Link>
            )}
          </div>
          <dl className="mt-10 grid max-w-2xl grid-cols-2 gap-px overflow-hidden rounded-lg bg-white/10 sm:grid-cols-4">
            {[
              { label: "Screens", value: totals.total || CHAPTERS.reduce((n, c) => n + c.screens.length, 0) },
              { label: "Reachable", value: totals.ok },
              { label: "Sign-in gated", value: totals.guarded },
              { label: "Issues", value: error ? "!" : totals.broken },
            ].map((item) => (
              <div key={item.label} className="bg-[#131315] px-4 py-4">
                <dt className="text-[9px] font-extrabold uppercase tracking-[.16em] text-white/50">{item.label}</dt>
                <dd className="mt-1 text-2xl font-black tabular-nums">{loading ? "…" : item.value}</dd>
              </div>
            ))}
          </dl>
          {error && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-md bg-red-500/15 px-3 py-2 text-[11px] font-semibold text-red-200">
              <CircleAlert className="h-4 w-4" /> {error}
            </p>
          )}
        </div>
      </section>

      {/* Chapter rail */}
      <nav aria-label="Tour chapters" className="sticky top-0 z-30 border-b border-[#eef0f1] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] gap-1 overflow-x-auto px-4 py-3 sm:px-6 lg:px-8">
          {CHAPTERS.map((chapter, index) => {
            const done = chapter.screens.every((screen) => {
              const probe = probes.get(screen.path);
              return !probe || probe.status === 200 || probe.status === 307;
            });
            return (
              <a key={chapter.id} href={`#${chapter.id}`} className="group flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#54595e] hover:bg-[#f9f9f9] hover:text-[#131315]">
                <span className="grid h-5 w-5 place-items-center rounded-full text-[9px] text-white" style={{ background: chapter.accent }}>
                  {done && !loading ? <CheckCircle2 className="h-3 w-3" /> : index + 1}
                </span>
                {chapter.title}
              </a>
            );
          })}
          <Link href="/" className="ml-auto hidden shrink-0 items-center gap-1 rounded-md px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#e4002e] hover:bg-[#fff5f5] sm:flex">
            Open the site <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </nav>

      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8">
        {CHAPTERS.map((chapter, chapterIndex) => {
          const locked = chapter.screens.filter((screen) => {
            if (screen.access === "public") return false;
            if (screen.access === "client") return !viewer;
            return !isOperator;
          });
          return (
            <section key={chapter.id} id={chapter.id} className="scroll-mt-20 border-b border-[#eef0f1] py-10 first:pt-0 last:border-0">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-start gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-sm font-black text-white" style={{ background: chapter.accent }}>
                    {String(chapterIndex + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2 className="text-2xl font-black tracking-[-0.02em] text-[#131315]">{chapter.title}</h2>
                    <p className="mt-1 max-w-xl text-[13px] leading-5 text-[#54595e]">{chapter.blurb}</p>
                  </div>
                </div>
                {locked.length > 0 && (
                  <Link href="/login/?redirect=/tour/" className="inline-flex items-center gap-2 rounded-md border border-[#e5e9ec] px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-[#54595e] hover:border-[#c4c8cc]">
                    <LogIn className="h-3.5 w-3.5" /> {locked.length} screen{locked.length > 1 ? "s" : ""} need a sign-in
                  </Link>
                )}
              </div>

              <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {chapter.screens.map((screen) => {
                  const probe = probes.get(screen.path);
                  const tone = probe ? statusTone(probe.status, screen.access) : null;
                  return (
                    <li key={screen.path}>
                      <Link
                        href={screen.path}
                        className="group flex h-full flex-col rounded-lg border border-[#e5e9ec] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#c4c8cc] hover:shadow-[0_10px_30px_-18px_rgba(19,19,21,.45)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#939699]">{screen.access === "public" ? "Public" : screen.access === "client" ? "Signed-in" : "Operator"}</p>
                            <p className="mt-1 text-[15px] font-black text-[#131315]">{screen.name}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider ${tone ? tone.className : "bg-[#f9f9f9] text-[#939699]"}`}>
                            {loading && !probe ? "…" : tone ? tone.label : "—"}
                          </span>
                        </div>
                        <p className="mt-2 flex-1 text-[12px] leading-5 text-[#54595e]">{screen.note}</p>
                        <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-[#939699]">
                          <code className="rounded bg-[#f9f9f9] px-1.5 py-0.5 text-[10px] text-[#54595e]">{screen.path}</code>
                          <span className="inline-flex items-center gap-1 text-[#e4002e]">
                            Open <ChevronRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        <section className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { icon: LayoutGrid, title: "Same chrome everywhere", body: "The public site shares one header, risk bar and footer, so every screen feels like one product." },
            { icon: MonitorSmartphone, title: "One system, three widths", body: "Marketing pages, the mobile app shell and the operator console share the same tokens and components." },
            { icon: ShieldCheck, title: "Honest states", body: "When a provider, gateway or method is not configured, the UI says so — the tour flags exactly which screens are gated." },
          ].map((card) => (
            <div key={card.title} className="rounded-lg border border-[#e5e9ec] bg-white p-5">
              <card.icon className="h-5 w-5 text-[#e4002e]" />
              <p className="mt-3 text-sm font-black text-[#131315]">{card.title}</p>
              <p className="mt-1 text-[12px] leading-5 text-[#54595e]">{card.body}</p>
            </div>
          ))}
        </section>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-[#131315] px-6 py-7 text-white">
          <div className="flex items-center gap-4">
            <AxiMark tone="white" className="h-7 w-auto" />
            <div>
              <p className="text-sm font-black">Start the story yourself</p>
              <p className="text-[12px] text-white/60">Begin at the homepage, or jump straight into an account.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[#131315]">
              <ChevronLeft className="h-3.5 w-3.5" /> Homepage
            </Link>
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-md bg-[#e4002e] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
              Open an account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </PublicPage>
  );
}
