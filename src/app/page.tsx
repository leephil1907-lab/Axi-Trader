"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bitcoin,
  CircleHelp,
  Globe2,
  LineChart,
  Menu,
  ShieldCheck,
  Smartphone,
  WalletCards,
  X,
} from "lucide-react";
import LiveChatBot from "@/components/LiveChatBot";

const navItems = [
  { label: "Markets", href: "/markets/" },
  { label: "Platforms", href: "/trading/" },
  { label: "Copy trading", href: "/copy-trading/" },
  { label: "Learn", href: "/helpcenter/" },
];

const products = [
  {
    number: "01",
    title: "Forex & CFDs",
    description: "Explore currency pairs and other CFD markets from one trading workspace.",
    detail: "Browse markets",
    href: "/markets/",
    icon: LineChart,
  },
  {
    number: "02",
    title: "Digital assets",
    description: "Follow crypto markets and review available instruments in your account.",
    detail: "Explore crypto",
    href: "/markets/",
    icon: Bitcoin,
  },
  {
    number: "03",
    title: "Copy trading",
    description: "Discover the copy-trading experience and manage your participation.",
    detail: "How it works",
    href: "/copy-trading/",
    icon: Globe2,
  },
];

const platforms = [
  {
    title: "AxiTrades web platform",
    description: "Review markets, monitor positions and manage trading activity in your browser.",
    label: "WEB PLATFORM",
    href: "/trading/",
    icon: BarChart3,
  },
  {
    title: "Client portal",
    description: "Manage your profile, account details and verification workflow.",
    label: "ACCOUNT",
    href: "/dashboard/",
    icon: Smartphone,
  },
  {
    title: "Copy trading",
    description: "Explore the copy-trading experience and manage your participation.",
    label: "COPY TRADING",
    href: "/copy-trading/",
    icon: Globe2,
  },
];

function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" aria-label="AxiTrades home" className="inline-flex items-center gap-2.5">
      <span aria-hidden="true" className="flex h-8 w-8 items-end justify-center gap-[3px] rounded-[9px] bg-[#e4002e] p-[7px]">
        <i className="h-2 w-[3px] rounded-full bg-white" />
        <i className="h-3.5 w-[3px] rounded-full bg-white" />
        <i className="h-[18px] w-[3px] rounded-full bg-white" />
      </span>
      <span className={`text-[22px] font-black tracking-[-.07em] ${inverse ? "text-white" : "text-[#171717]"}`}>AxiTrades</span>
    </Link>
  );
}

function WorkspacePreview() {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#171719] p-4 text-white shadow-[0_30px_80px_rgba(0,0,0,.22)] sm:p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/40">Trading workspace</p>
          <p className="mt-1 text-base font-semibold">Your markets, in one view</p>
        </div>
        <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] text-white/55">Platform preview</span>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-[.8fr_1.2fr]">
        <div className="grid gap-3">
          {[
            ["Watchlist", "Follow instruments"],
            ["Portfolio", "Review account equity"],
            ["Positions", "Manage open trades"],
          ].map(([title, subtitle]) => (
            <div key={title} className="rounded-xl border border-white/10 bg-white/[.045] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">{title}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#e4002e]" />
              </div>
              <p className="mt-2 text-[11px] text-white/45">{subtitle}</p>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-white/10 bg-[#202023] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[.16em] text-white/40">Order workflow</p>
              <p className="mt-1 text-lg font-semibold">Trade with clarity</p>
            </div>
            <BarChart3 className="text-[#e4002e]" size={20} />
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["01", "Choose an available instrument"],
              ["02", "Review the quote and order details"],
              ["03", "Manage risk before submitting"],
            ].map(([number, label]) => (
              <div key={number} className="flex items-center gap-3 rounded-lg border border-white/[.08] bg-white/[.035] p-3">
                <span className="text-[10px] font-extrabold text-[#ff496b]">{number}</span>
                <span className="text-xs font-medium text-white/80">{label}</span>
              </div>
            ))}
          </div>
          <Link href="/markets/" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#e4002e] px-4 py-3 text-xs font-bold text-white transition-colors hover:bg-[#bf0027]">
            Explore markets <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
      <p className="mt-4 text-[10px] leading-5 text-white/35">Illustrative interface preview. Market data and trading functions depend on configured providers and account permissions.</p>
    </div>
  );
}

export default function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f7f6f3] text-[#191919]">
      <div className="bg-[#171719] px-4 py-2 text-center text-[10px] leading-4 text-white/65 sm:text-[11px]">
        Trading leveraged products involves risk. Review the product information and risk disclosures before trading.
      </div>

      <header className="sticky top-0 z-50 border-b border-black/[.07] bg-[#f7f6f3]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between px-5 lg:px-8">
          <Brand />
          <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="text-[13px] font-semibold text-black/65 transition-colors hover:text-[#e4002e]">{item.label}</Link>
            ))}
          </nav>
          <div className="hidden items-center gap-5 lg:flex">
            <Link href="/login/" className="text-[13px] font-bold text-black/75 transition-colors hover:text-[#e4002e]">Log in</Link>
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-lg bg-[#e4002e] px-5 py-3 text-[11px] font-extrabold uppercase tracking-[.1em] text-white transition-colors hover:bg-[#bd0026]">
              Open an account <ArrowUpRight size={14} />
            </Link>
          </div>
          <button type="button" onClick={() => setMenuOpen((value) => !value)} aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="mobile-navigation" className="rounded-lg border border-black/10 p-2.5 lg:hidden">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        {menuOpen && (
          <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-black/10 bg-[#f7f6f3] px-5 py-5 lg:hidden">
            <div className="mx-auto grid max-w-[1320px] gap-1">
              {navItems.map((item) => (
                <Link key={item.href} onClick={() => setMenuOpen(false)} href={item.href} className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-black/[.04]">{item.label}</Link>
              ))}
              <Link onClick={() => setMenuOpen(false)} href="/login/" className="rounded-lg px-3 py-3 text-sm font-semibold hover:bg-black/[.04]">Log in</Link>
              <Link onClick={() => setMenuOpen(false)} href="/register/" className="mt-2 rounded-lg bg-[#e4002e] px-4 py-3 text-center text-xs font-extrabold uppercase tracking-[.1em] text-white">Open an account</Link>
            </div>
          </nav>
        )}
      </header>

      <main>
        <section className="relative overflow-hidden bg-[#f0eee9]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-[-180px] h-[600px] w-[600px] rounded-full border border-black/[.045]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 top-[-100px] h-[430px] w-[430px] rounded-full border border-black/[.045]" />
          <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 py-16 sm:py-20 lg:grid-cols-[.92fr_1.08fr] lg:gap-14 lg:px-8 lg:py-24">
            <div className="relative z-10">
              <p className="mb-6 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">
                <span className="h-[2px] w-7 bg-[#e4002e]" /> A more considered trading experience
              </p>
              <h1 className="max-w-[650px] text-[clamp(3.2rem,6.3vw,6.2rem)] font-black leading-[.94] tracking-[-.065em]">
                Your markets.<br />Your strategy.<br /><span className="text-[#e4002e]">One clear view.</span>
              </h1>
              <p className="mt-7 max-w-[520px] text-base leading-7 text-black/60 sm:text-[17px]">
                Explore available markets, review your portfolio and manage your trading activity through a focused web experience.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/register/" className="inline-flex items-center gap-3 rounded-lg bg-[#e4002e] px-6 py-4 text-[11px] font-extrabold uppercase tracking-[.12em] text-white transition-colors hover:bg-[#bd0026]">
                  Get started <ArrowRight size={16} />
                </Link>
                <Link href="/markets/" className="inline-flex items-center gap-2 rounded-lg border border-black/15 px-6 py-4 text-[11px] font-extrabold uppercase tracking-[.12em] text-black/80 transition-colors hover:border-black/40">
                  Explore markets <ArrowUpRight size={15} />
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-[11px] font-semibold text-black/50">
                <span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-[#e4002e]" /> Account controls</span>
                <span className="inline-flex items-center gap-2"><WalletCards size={15} className="text-[#e4002e]" /> Funding requests</span>
                <span className="inline-flex items-center gap-2"><CircleHelp size={15} className="text-[#e4002e]" /> Help when needed</span>
              </div>
            </div>
            <div className="relative z-10 lg:pl-2">
              <WorkspacePreview />
            </div>
          </div>
        </section>

        <section className="border-y border-black/[.07] bg-white">
          <div className="mx-auto grid max-w-[1320px] gap-7 px-5 py-8 sm:grid-cols-3 lg:px-8">
            {[
              ["Market access", "Review instruments and available quotes."],
              ["Account overview", "Keep key account information together."],
              ["Risk controls", "Review order details before taking action."],
            ].map(([title, description], index) => (
              <div key={title} className="flex gap-4">
                <span className="pt-1 text-[11px] font-extrabold tracking-[.12em] text-[#e4002e]">0{index + 1}</span>
                <div><h2 className="text-sm font-extrabold">{title}</h2><p className="mt-1 text-xs leading-5 text-black/50">{description}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-[1320px] px-5 py-16 lg:px-8 lg:py-24">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Markets</p>
                <h2 className="mt-4 max-w-[650px] text-4xl font-black leading-[1.02] tracking-[-.05em] sm:text-5xl">Different markets.<br />One place to explore.</h2>
              </div>
              <Link href="/markets/" className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.1em] hover:text-[#e4002e]">View available markets <ArrowUpRight size={15} /></Link>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {products.map((product) => {
                const Icon = product.icon;
                return (
                  <Link key={product.number} href={product.href} className="group flex min-h-[280px] flex-col rounded-[20px] border border-black/[.09] bg-[#f7f6f3] p-7 transition-colors hover:border-[#e4002e]/40 hover:bg-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold tracking-[.18em] text-black/35">{product.number}</span>
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-white text-[#e4002e]"><Icon size={20} /></span>
                    </div>
                    <h3 className="mt-9 text-2xl font-extrabold tracking-[-.04em]">{product.title}</h3>
                    <p className="mt-3 max-w-[300px] text-sm leading-6 text-black/55">{product.description}</p>
                    <span className="mt-auto inline-flex items-center gap-2 pt-8 text-[10px] font-extrabold uppercase tracking-[.13em] group-hover:text-[#e4002e]">{product.detail} <ArrowUpRight size={14} /></span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-[#171719] text-white">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-16 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:px-8 lg:py-24">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#ff496b]">Trading platforms</p>
              <h2 className="mt-4 max-w-[500px] text-4xl font-black leading-[1.02] tracking-[-.05em] sm:text-5xl">Choose the workspace that suits your process.</h2>
              <p className="mt-5 max-w-[450px] text-sm leading-7 text-white/55">Move from market research to account management with platform access designed for desktop and mobile.</p>
              <Link href="/trading/" className="mt-8 inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.13em] text-white hover:text-[#ff496b]">Explore trading <ArrowRight size={15} /></Link>
            </div>
            <div className="grid gap-3">
              {platforms.map((platform, index) => {
                const Icon = platform.icon;
                return (
                  <Link key={platform.title} href={platform.href} className="group grid gap-4 rounded-2xl border border-white/10 bg-white/[.035] p-5 transition-colors hover:border-white/25 hover:bg-white/[.07] sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-6">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/[.07] text-[#ff496b]"><Icon size={21} /></span>
                    <span><span className="block text-[9px] font-extrabold tracking-[.18em] text-white/35">{platform.label}</span><span className="mt-1 block text-lg font-bold">{platform.title}</span><span className="mt-1 block max-w-[480px] text-xs leading-5 text-white/45">{platform.description}</span></span>
                    <ArrowUpRight size={18} className="text-white/40 transition-colors group-hover:text-[#ff496b]" />
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="bg-[#f0eee9]">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-16 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Your account</p>
              <h2 className="mt-4 max-w-[540px] text-4xl font-black leading-[1.02] tracking-[-.05em] sm:text-5xl">The important details, within reach.</h2>
              <p className="mt-5 max-w-[500px] text-sm leading-7 text-black/55">Manage your profile, verification documents, funding requests and trading activity through your secure account area.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register/" className="rounded-lg bg-[#e4002e] px-6 py-4 text-[10px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#bd0026]">Create account</Link>
                <Link href="/login/" className="rounded-lg border border-black/15 px-6 py-4 text-[10px] font-extrabold uppercase tracking-[.12em] hover:border-black/40">Client login</Link>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                [ShieldCheck, "Identity verification", "Submit and track verification documents."],
                [WalletCards, "Funding requests", "Review deposits and withdrawal requests."],
                [BarChart3, "Trading activity", "Review available account and position information."],
                [CircleHelp, "Help centre", "Find guidance and contact support."],
              ].map(([Icon, title, description]) => {
                const FeatureIcon = Icon as typeof ShieldCheck;
                return <div key={title as string} className="rounded-2xl border border-black/[.08] bg-white p-6"><FeatureIcon size={21} className="text-[#e4002e]" /><h3 className="mt-5 text-sm font-extrabold">{title as string}</h3><p className="mt-2 text-xs leading-5 text-black/50">{description as string}</p></div>;
              })}
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-16 lg:px-8 lg:py-20">
          <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-8 rounded-[24px] bg-[#e4002e] p-8 text-white sm:p-12 lg:flex-row lg:items-center">
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-white/65">Start here</p><h2 className="mt-3 max-w-[650px] text-3xl font-black leading-tight tracking-[-.04em] sm:text-4xl">Make your next market decision with a clearer view.</h2></div>
            <Link href="/register/" className="inline-flex shrink-0 items-center gap-3 rounded-lg bg-white px-6 py-4 text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e] transition-colors hover:bg-[#f3eeee]">Open an account <ArrowRight size={15} /></Link>
          </div>
        </section>
      </main>

      <section className="border-t border-black/[.08] bg-white">
        <div className="mx-auto max-w-[1320px] px-5 py-10 lg:px-8">
          <h2 className="text-[10px] font-extrabold uppercase tracking-[.16em] text-black/50">Important information</h2>
          <p className="mt-3 max-w-5xl text-[11px] leading-6 text-black/45">Trading leveraged products involves a high level of risk and may not be suitable for all investors. You may lose more than your initial investment. Information on this website is general in nature and is not investment advice. Market data, product availability and execution depend on the providers and services configured for your account. AxiTrades is an independent platform and is not affiliated with, endorsed by, or part of Axi or AxiTrader.</p>
        </div>
      </section>

      <footer className="bg-[#171719] text-white">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
          <div><Brand inverse /><p className="mt-5 max-w-[260px] text-xs leading-6 text-white/45">A focused trading workspace for market access and account management.</p></div>
          <div><p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-white/35">Explore</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/65"><Link href="/markets/" className="hover:text-white">Markets</Link><Link href="/trading/" className="hover:text-white">Trading</Link><Link href="/copy-trading/" className="hover:text-white">Copy trading</Link></div></div>
          <div><p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-white/35">Account</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/65"><Link href="/register/" className="hover:text-white">Open account</Link><Link href="/login/" className="hover:text-white">Log in</Link><Link href="/wallet/" className="hover:text-white">Wallet</Link></div></div>
          <div><p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-white/35">Support</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/65"><Link href="/helpcenter/" className="hover:text-white">Help centre</Link><Link href="/help/" className="hover:text-white">Contact</Link></div></div>
        </div>
        <div className="border-t border-white/10"><div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-5 text-[10px] text-white/35 sm:flex-row sm:items-center sm:justify-between lg:px-8"><span>© {new Date().getFullYear()} AxiTrades. All rights reserved.</span><span>Independent platform · Risk disclosures apply</span></div></div>
      </footer>
      <LiveChatBot />
    </div>
  );
}
