"use client";

import Link from "next/link";
import { AxiLogo } from "@/components/AxiLogo";
import { useEffect, useState } from "react";
import { ChevronDown, Globe, Menu, Smartphone, X } from "lucide-react";
import { CATEGORIES, INSTRUMENT_INFO, instrumentsIn } from "@/lib/markets-catalogue";

/** The Axi "three stroke" wordmark, rendered as inline SVG (no external asset). */
export function AxiMark({ tone = "red", className = "h-[26px] w-auto sm:h-[28px]" }: { tone?: "red" | "white" | "dark"; className?: string }) {
  // The real AXI wordmark from the reference site, tinted per surface.
  const color = tone === "white" ? "#ffffff" : tone === "dark" ? "#131315" : "#e4002e";
  return (
    <span style={{ color }} className="inline-flex">
      <AxiLogo className={className} />
    </span>
  );
}
const NAV: Array<{ label: string; href: string; children?: Array<{ label: string; href: string; note?: string }> }> = [
  {
    label: "Markets",
    href: "/trade/markets/",
    children: [
      { label: "All markets", href: "/trade/markets/", note: `${INSTRUMENT_INFO.length} instruments` },
      ...CATEGORIES.map((category) => ({
        label: category.label,
        href: `/trade/markets/${category.slug}/`,
        note: `${instrumentsIn(category.id).length} ${category.unit}`,
      })),
      { label: "Live screener", href: "/markets/" },
    ],
  },
  {
    label: "Trade",
    href: "/trade/",
    children: [
      { label: "Trade overview", href: "/trade/" },
      { label: "Account types", href: "/trading-accounts/" },
      { label: "Free demo account", href: "/demo-account/" },
      { label: "Funded trader program", href: "/funded-trader-program/" },
      { label: "Trading platforms", href: "/trading-platforms/" },
      { label: "MetaTrader 4", href: "/trading-platforms/#metatrader-4" },
      { label: "MetaTrader 5", href: "/trading-platforms/#metatrader-5" },
      { label: "Copy trading", href: "/copy-trading/" },
      { label: "MCP integration", href: "/trading-platforms/mcp/" },
      { label: "Trading tools", href: "/trading-tools/" },
    ],
  },
  {
    label: "Education",
    href: "/learn/",
    children: [
      { label: "Education tracks", href: "/learn/" },
      { label: "Blog", href: "/blog/" },
      { label: "Getting started", href: "/getting-started/" },
      { label: "Help centre", href: "/helpcenter/" },
      { label: "Platform tour", href: "/tour/" },
    ],
  },
  {
    label: "Partnerships",
    href: "/partnerships/",
    children: [
      { label: "Partner programmes", href: "/partnerships/" },
      { label: "Sponsorship", href: "/company/sponsorship/" },
      { label: "Contact the team", href: "/contact/" },
    ],
  },
  {
    label: "Our Company",
    href: "/about/",
    children: [
      { label: "About Axi", href: "/about/" },
      { label: "Why Axi", href: "/#why" },
      { label: "Funding methods", href: "/funding/" },
      { label: "Legal documentation", href: "/legal/" },
      { label: "Contact us", href: "/contact/" },
    ],
  },
];

export function RiskBar() {
  return (
    <div className="bg-[#090a0d] px-4 py-2 text-center text-[10px] leading-4 text-white/55">
      CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.
    </div>
  );
}

export function SiteHeader({ active }: { active?: string }) {
  const [open, setOpen] = useState(false);
  const [mobileSub, setMobileSub] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.pathname);
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-[#eef0f1] bg-white">
      <div className="mx-auto flex h-[62px] max-w-[1440px] items-center gap-8 px-4 sm:px-6 lg:h-[70px] lg:px-10">
        <Link href="/" aria-label="Axi home" className="shrink-0"><AxiMark /></Link>

        <nav aria-label="Main" className="hidden items-center gap-2 xl:flex">
          {NAV.map((item) => {
            const isActive = active === item.label || (origin && item.href !== "/" && (item.href.split("#")[0].length > 1 && origin.startsWith(item.href.split("#")[0])) && item.href !== "/markets/");
            return (
              <div key={item.label} className="group relative">
                <Link
                  href={item.href}
                  className={`flex items-center gap-1 rounded-[6px] px-3 py-2 text-[16px] font-medium transition ${isActive ? "text-[#e4002e]" : "text-[#131315] hover:text-[#54595e]"}`}
                >
                  {item.label}
                  {item.children && <ChevronDown className="h-3 w-3 opacity-50" />}
                </Link>
                {item.children && (
                  <div className="invisible absolute left-0 top-full w-[300px] translate-y-1 rounded-[8px] border border-[#eef0f1] bg-white p-2 opacity-0 shadow-[0_12px_32px_rgba(9,10,13,.12)] transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                    {item.children.map((child) => (
                      <Link key={child.href} href={child.href} className="flex items-center justify-between gap-3 rounded-[6px] px-3 py-2.5 text-[14px] font-normal text-[#131315] hover:bg-[#f9f9f9]">
                        <span>{child.label}</span>
                        {child.note && <span className="shrink-0 text-[10px] font-bold tabular-nums text-[#b4b6b6]">{child.note}</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-[6px] px-2.5 py-2 text-[14px] font-medium text-[#393b40] sm:flex">
            <Globe className="h-3.5 w-3.5" /> EN
          </span>
          <Link href="/login/" className="hidden rounded-[6px] bg-[#eef0f1] px-5 py-2.5 text-[14px] font-medium text-[#131315] transition hover:bg-[#e5e9ec] sm:block">Login</Link>
          <Link href="/register/" className="hidden rounded-[6px] bg-[#e4002e] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#b20024] sm:block">Open Account</Link>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="rounded-[3px] p-2 lg:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-black/10 bg-white lg:hidden">
          <div className="mx-auto max-w-[1320px] px-4 py-3">
            {NAV.map((item) => (
              <div key={item.label} className="border-b border-[#eef0f1] last:border-0">
                <div className="flex items-center">
                  <Link href={item.href} onClick={() => setOpen(false)} className="flex-1 py-3 text-sm font-bold text-[#131315]">{item.label}</Link>
                  {item.children && (
                    <button type="button" aria-label={`Show ${item.label} links`} onClick={() => setMobileSub(mobileSub === item.label ? null : item.label)} className="p-2 text-[#77797a]">
                      <ChevronDown className={`h-4 w-4 transition ${mobileSub === item.label ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>
                {item.children && mobileSub === item.label && (
                  <div className="pb-2 pl-3">
                    {item.children.map((child) => (
                      <Link key={child.href} href={child.href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 py-2 text-[13px] text-[#54595e]">
                        <span>{child.label}</span>
                        {child.note && <span className="text-[10px] font-bold text-[#b4b6b6]">{child.note}</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/login/" onClick={() => setOpen(false)} className="rounded-[6px] bg-[#eef0f1] py-3 text-center text-[14px] font-medium">Login</Link>
              <Link href="/register/" onClick={() => setOpen(false)} className="rounded-[6px] bg-[#e4002e] py-3 text-center text-[14px] font-medium text-white">Open account</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

const FOOTER_COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string }> }> = [
  {
    title: "Essentials",
    links: [
      { label: "How to open an account", href: "/getting-started/" },
      { label: "Payment Methods", href: "/funding/" },
      { label: "Download MT4", href: "/platforms/#mt4" },
      { label: "Download MT5", href: "/platforms/#mt5" },
      { label: "Download Axi App", href: "/platforms/#app" },
    ],
  },
  {
    title: "Trading",
    links: [
      { label: "Trade overview", href: "/trade/" },
      { label: "All markets", href: "/trade/markets/" },
      { label: "Account Types", href: "/trading-accounts/" },
      { label: "Free demo account", href: "/demo-account/" },
      { label: "Funded trader program", href: "/funded-trader-program/" },
      { label: "Platforms", href: "/trading-platforms/" },
      { label: "Tools", href: "/trading-tools/" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Axi", href: "/about/" },
      { label: "Sponsorship", href: "/company/sponsorship/" },
      { label: "Partner programmes", href: "/partnerships/" },
      { label: "Blog", href: "/blog/" },
      { label: "Platform tour", href: "/tour/" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Legal Documentation", href: "/legal/" },
      { label: "Product Schedule", href: "/legal/#schedule" },
      { label: "Client Agreement", href: "/legal/#agreement" },
      { label: "Complaints Handling", href: "/legal/#complaints" },
      { label: "Privacy Policy", href: "/legal/#privacy" },
      { label: "Website Terms & Conditions", href: "/legal/#terms" },
    ],
  },
  {
    title: "Client support",
    links: [
      { label: "Request a callback", href: "/contact/" },
      { label: "WhatsApp", href: "/contact/" },
      { label: "Help Centre", href: "/helpcenter/" },
      { label: "Deposits & withdrawals", href: "/funding/" },
      { label: "Contact us", href: "/contact/" },
    ],
  },
];

/** App-download badges, mirroring the two buttons AXI places above the columns. */
const APP_BADGES = [
  { top: "Download on the", bottom: "App Store", href: "/platforms/#app" },
  { top: "Get it on", bottom: "Google Play", href: "/platforms/#app" },
];

export function SiteFooter() {
  return (
    <footer className="bg-[#090a0d] text-white">
      <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-white/10 pb-10 sm:flex-row sm:items-center sm:justify-between">
          <AxiMark tone="white" />
          <div className="flex flex-wrap gap-3">
            {APP_BADGES.map((badge) => (
              <Link key={badge.bottom} href={badge.href} className="flex items-center gap-2.5 rounded-[5px] border border-white/25 px-4 py-2.5 transition hover:border-white/60">
                <Smartphone className="h-5 w-5 text-white/70" aria-hidden="true" />
                <span className="leading-tight">
                  <span className="block text-[8px] font-semibold uppercase tracking-[.14em] text-white/50">{badge.top}</span>
                  <span className="block text-[13px] font-bold text-white">{badge.bottom}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="grid gap-10 pt-10 sm:grid-cols-2 lg:grid-cols-5">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/40">{column.title}</p>
              <div className="mt-4 grid gap-2.5">
                {column.links.map((link) => (
                  <Link key={`${column.title}-${link.label}`} href={link.href} className="text-[13px] font-medium text-white/70 transition hover:text-white">{link.label}</Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 space-y-4 border-t border-white/10 pt-8 text-[11px] leading-5 text-white/45">
          <p>
            Axi is a trading name of AxiTrader LLC (AxiTrader), which is incorporated in St Vincent and the Grenadines. Registered by the Financial Services Authority. Address: Euro House, Richmond Hill Road, Kingstown, St Vincent and the Grenadines.
          </p>
          <p>
            Over-the-counter derivatives are complex instruments and come with a high risk of losing substantially more than your initial investment rapidly due to leverage. You should consider whether you understand how over-the-counter derivatives work and whether you can afford to take the high level of risk to your capital. Investing in over-the-counter derivatives carries significant risks and is not suitable for all investors.
          </p>
          <p>
            When acquiring our derivative products you have no entitlement, right or obligation to the underlying financial asset. AxiTrader is not a financial adviser and all services are provided on an execution only basis. Information is of a general nature only and does not consider your financial objectives, needs or personal circumstances. Important legal documents in relation to our products and services are available <Link href="/legal/" className="text-white/70 underline hover:text-white">on our website</Link>. You should read and understand these documents before applying for any AxiTrader products or services and obtain independent professional advice as necessary.
          </p>
          <p>
            The information on this website is not intended for Australian and New Zealand residents.
          </p>
          <div className="flex flex-col gap-2 border-t border-white/10 pt-6 text-[11px] text-white/35 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} AxiTrader LLC. All rights reserved.</span>
            <span className="flex flex-wrap gap-4">
              <Link href="/legal/#terms" className="hover:text-white/70">Website Terms &amp; Conditions</Link>
              <Link href="/legal/#privacy" className="hover:text-white/70">Privacy Policy</Link>
              <Link href="/legal/#schedule" className="hover:text-white/70">Product Schedule</Link>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Consistent page furniture for public marketing pages. */
export function PublicPage({ active, children }: { active?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#131315]">
      <RiskBar />
      <SiteHeader active={active} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Shared eyebrow/kicker used across sections. */
export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#e4002e]">{"///"} {children}</p>;
}
