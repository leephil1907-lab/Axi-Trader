"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Globe, Menu, X } from "lucide-react";

/** The Axi "three stroke" wordmark, rendered as inline SVG (no external asset). */
export function AxiMark({ tone = "red" }: { tone?: "red" | "white" | "dark" }) {
  const color = tone === "white" ? "#ffffff" : tone === "dark" ? "#17191a" : "#e4002e";
  return (
    <svg viewBox="0 0 118 34" role="img" aria-label="Axi" className="h-[26px] w-auto sm:h-[28px]">
      <g fill={color}>
        <path d="M0 33.5 L9.6 0 L17.6 0 L8 33.5 Z" />
        <path d="M14.4 33.5 L24 0 L32 0 L22.4 33.5 Z" opacity="0.72" />
        <path d="M28.8 33.5 L38.4 0 L46.4 0 L36.8 33.5 Z" opacity="0.45" />
      </g>
      <text x="52" y="27" fill={color} fontFamily="Inter, ui-sans-serif, system-ui" fontSize="27" fontWeight="800" letterSpacing="-1.6">axi</text>
    </svg>
  );
}

const NAV: Array<{ label: string; href: string; children?: Array<{ label: string; href: string }> }> = [
  {
    label: "Trade",
    href: "/markets/",
    children: [
      { label: "All markets", href: "/markets/" },
      { label: "Forex", href: "/markets/?category=forex" },
      { label: "Indices", href: "/markets/?category=indices" },
      { label: "Commodities", href: "/markets/?category=metals" },
      { label: "Crypto", href: "/markets/?category=crypto" },
      { label: "Shares", href: "/markets/?category=shares" },
    ],
  },
  {
    label: "Platforms",
    href: "/platforms/",
    children: [
      { label: "Axi trading app", href: "/platforms/#app" },
      { label: "MetaTrader 4", href: "/platforms/#mt4" },
      { label: "MetaTrader 5", href: "/platforms/#mt5" },
      { label: "Copy trading", href: "/copy-trading/" },
    ],
  },
  { label: "Pricing", href: "/pricing/" },
  { label: "Copy trading", href: "/copy-trading/" },
  { label: "Learn", href: "/helpcenter/" },
];

export function RiskBar() {
  return (
    <div className="bg-[#0b0b0c] px-4 py-2 text-center text-[10px] leading-4 text-white/55">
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
    <header className="sticky top-0 z-50 border-b border-black/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Axi home" className="shrink-0"><AxiMark /></Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const isActive = active === item.label || (origin && item.href !== "/" && origin.startsWith(item.href.split("#")[0]) && item.href !== "/markets/");
            return (
              <div key={item.label} className="group relative">
                <Link
                  href={item.href}
                  className={`flex items-center gap-1 rounded-[3px] px-3 py-2 text-[13px] font-semibold transition ${isActive ? "text-[#e4002e]" : "text-[#26282a] hover:text-[#e4002e]"}`}
                >
                  {item.label}
                  {item.children && <ChevronDown className="h-3 w-3 opacity-50" />}
                </Link>
                {item.children && (
                  <div className="invisible absolute left-0 top-full w-60 translate-y-1 rounded-[4px] border border-[#e5e3df] bg-white p-2 opacity-0 shadow-[0_16px_40px_rgba(0,0,0,.10)] transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                    {item.children.map((child) => (
                      <Link key={child.href} href={child.href} className="block rounded-[3px] px-3 py-2 text-[13px] font-medium text-[#26282a] hover:bg-[#f6f4f0] hover:text-[#e4002e]">
                        {child.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-[3px] px-2.5 py-2 text-[12px] font-semibold text-[#54585a] sm:flex">
            <Globe className="h-3.5 w-3.5" /> EN
          </span>
          <Link href="/login/" className="hidden rounded-[3px] px-3.5 py-2.5 text-[12px] font-bold text-[#17191a] hover:bg-[#f6f4f0] sm:block">Login</Link>
          <Link href="/register/" className="hidden rounded-[3px] bg-[#e4002e] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em] text-white transition hover:bg-[#c00026] sm:block">
            Open account
          </Link>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="rounded-[3px] p-2 lg:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-black/10 bg-white lg:hidden">
          <div className="mx-auto max-w-[1320px] px-4 py-3">
            {NAV.map((item) => (
              <div key={item.label} className="border-b border-[#eeeae4] last:border-0">
                <div className="flex items-center">
                  <Link href={item.href} onClick={() => setOpen(false)} className="flex-1 py-3 text-sm font-bold text-[#17191a]">{item.label}</Link>
                  {item.children && (
                    <button type="button" aria-label={`Show ${item.label} links`} onClick={() => setMobileSub(mobileSub === item.label ? null : item.label)} className="p-2 text-[#77797a]">
                      <ChevronDown className={`h-4 w-4 transition ${mobileSub === item.label ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>
                {item.children && mobileSub === item.label && (
                  <div className="pb-2 pl-3">
                    {item.children.map((child) => (
                      <Link key={child.href} href={child.href} onClick={() => setOpen(false)} className="block py-2 text-[13px] text-[#54585a]">{child.label}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/login/" onClick={() => setOpen(false)} className="rounded-[3px] border border-[#d8d5cf] py-3 text-center text-[11px] font-extrabold uppercase tracking-[.1em]">Login</Link>
              <Link href="/register/" onClick={() => setOpen(false)} className="rounded-[3px] bg-[#e4002e] py-3 text-center text-[11px] font-extrabold uppercase tracking-[.1em] text-white">Open account</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

const FOOTER_COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string }> }> = [
  {
    title: "Trade",
    links: [
      { label: "Markets", href: "/markets/" },
      { label: "Pricing & spreads", href: "/pricing/" },
      { label: "Account types", href: "/pricing/#accounts" },
      { label: "Trading platforms", href: "/platforms/" },
      { label: "Copy trading", href: "/copy-trading/" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: "/about/" },
      { label: "Legal documents", href: "/legal/" },
      { label: "Regulation", href: "/legal/#regulation" },
      { label: "Risk disclosure", href: "/legal/#risk" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help centre", href: "/helpcenter/" },
      { label: "Contact us", href: "/contact/" },
      { label: "Deposits", href: "/deposit/" },
      { label: "Withdrawals", href: "/withdraw/" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Open an account", href: "/register/" },
      { label: "Client login", href: "/login/" },
      { label: "Verify identity", href: "/verify/" },
      { label: "Account security", href: "/legal/#security" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-[#0b0b0c] text-white">
      <div className="mx-auto max-w-[1320px] px-4 pb-10 pt-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
          <div>
            <AxiMark tone="white" />
            <p className="mt-5 max-w-[260px] text-[13px] leading-6 text-white/50">
              Multi-asset CFD and forex trading with a client portal you control: live pricing, transparent funding review and platform choice.
            </p>
            <Link href="/register/" className="mt-6 inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-5 py-3 text-[11px] font-extrabold uppercase tracking-[.1em] text-white hover:bg-[#c00026]">
              Open account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/40">{column.title}</p>
              <div className="mt-4 grid gap-2.5">
                {column.links.map((link) => (
                  <Link key={link.href} href={link.href} className="text-[13px] font-medium text-white/70 transition hover:text-white">{link.label}</Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-white/10 pt-8">
          <h2 className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/40">Risk warning</h2>
          <p className="mt-3 max-w-4xl text-[11px] leading-5 text-white/45">
            Trading leveraged products such as CFDs involves a high level of risk and may not be suitable for all investors. The value of your investments can go down as well as up, and you may get back less than you invested. Past performance is not a reliable indicator of future results. Nothing on this site is investment advice or a recommendation to trade. Before trading, review the legal documents and make sure you understand the risks involved.
          </p>
          <div className="mt-7 flex flex-col gap-2 border-t border-white/10 pt-6 text-[11px] text-white/35 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} Axi Trader. All rights reserved.</span>
            <span className="flex flex-wrap gap-4">
              <Link href="/legal/" className="hover:text-white/70">Terms</Link>
              <Link href="/legal/#privacy" className="hover:text-white/70">Privacy</Link>
              <Link href="/legal/#risk" className="hover:text-white/70">Risk disclosure</Link>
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
    <div className="flex min-h-screen flex-col bg-white text-[#17191a]">
      <RiskBar />
      <SiteHeader active={active} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Shared eyebrow/kicker used across sections. */
export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#e4002e]">/// {children}</p>;
}
