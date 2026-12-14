"use client";

import Link from "next/link";
import { AxiLogo } from "@/components/AxiLogo";
import { Smartphone } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";

export { SiteHeader };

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

export function RiskBar() {
  return (
    <div className="bg-[#090a0d] px-4 py-2 text-center text-[10px] leading-4 text-white/55">
      CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage. You should consider whether you understand how CFDs work and whether you can afford to take the high risk of losing your money.
    </div>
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
