"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import {
  ArrowRight, ChevronDown, Menu, X, ShieldCheck, Globe2, ChartNoAxesCombined,
  Smartphone, Copy, GraduationCap, Headphones, CircleHelp, WalletCards,
  ArrowUpRight, Check, ChevronRight
} from "lucide-react";
import LiveChatBot from "@/components/LiveChatBot";

const navGroups = [
  { label: "Trading", items: [{ label: "Markets", href: "/markets/" }, { label: "Trading platform", href: "/trading/" }, { label: "Copy trading", href: "/copy-trading/" }] },
  { label: "Markets", items: [{ label: "Forex & CFDs", href: "/markets/" }, { label: "Cryptocurrencies", href: "/markets/" }, { label: "Market overview", href: "/markets/" }] },
  { label: "Learn", items: [{ label: "Trading education", href: "/helpcenter/" }, { label: "Market insights", href: "/help/" }, { label: "Help centre", href: "/helpcenter/" }] },
];

const products = [
  { eyebrow: "CFDs", title: "One account. Global markets.", copy: "Explore forex, indices, shares and commodities from a single trading account.", image: "/og-image.jpg", href: "/markets/", action: "Explore markets" },
  { eyebrow: "CRYPTO", title: "Digital assets, in focus.", copy: "Follow major cryptocurrency markets and review available instruments.", image: "/images/promo-crypto.png", href: "/markets/", action: "Explore crypto" },
  { eyebrow: "COPY TRADING", title: "Learn from other strategies.", copy: "Discover copy-trading tools and review how strategy following works.", image: "/images/promo-select.jpg", href: "/copy-trading/", action: "Discover copy trading" },
];

const platforms = [
  { title: "AxiTrades platform", copy: "A clear workspace for your watchlist, portfolio and account activity.", icon: ChartNoAxesCombined, href: "/trading/" },
  { title: "MetaTrader 4", copy: "Access the MT4 information and account workflow available on the platform.", icon: Smartphone, href: "/trading/" },
  { title: "MetaTrader 5", copy: "Review multi-asset trading tools and supported account options.", icon: Copy, href: "/trading/" },
  { title: "Copy trading", copy: "Explore strategy discovery and copy-trading features.", icon: Globe2, href: "/copy-trading/" },
];

function Brand() {
  return (
    <Link href="/" aria-label="AxiTrades home" className="inline-flex items-center gap-2.5">
      <span className="axi-mark" aria-hidden="true"><i /><i /><i /></span>
      <span className="text-[25px] font-black tracking-[-.075em] text-[#17191a]">axi<span className="font-semibold tracking-[-.055em] text-[#e4002e]">trades</span></span>
    </Link>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  return (
    <>
      <div className="bg-[#17191a] px-4 py-2 text-center text-[10px] leading-4 text-white/75 sm:text-[11px]">
        Trading leveraged products involves significant risk. Understand the risks before opening an account.
      </div>
      <header className="sticky top-0 z-50 border-b border-[#e9e7e3] bg-white">
        <div className="mx-auto flex h-[76px] max-w-[1320px] items-center justify-between px-5 lg:px-8">
          <Brand />
          <nav aria-label="Main navigation" className="hidden h-full items-center gap-1 lg:flex">
            {navGroups.map((group) => (
              <div key={group.label} className="relative flex h-full items-center">
                <button type="button" onClick={() => setActive(active === group.label ? null : group.label)} aria-expanded={active === group.label} className={`flex items-center gap-2 px-4 py-3 text-[13px] font-semibold transition-colors hover:text-[#e4002e] ${active === group.label ? "text-[#e4002e]" : "text-[#343637]"}`}>
                  {group.label}<ChevronDown size={14} className={`transition-transform ${active === group.label ? "rotate-180" : ""}`} />
                </button>
                {active === group.label && <div className="absolute left-0 top-[66px] w-64 rounded-b-lg border border-[#e8e6e2] bg-white p-2 shadow-xl">
                  {group.items.map(item => <Link key={item.label} href={item.href} onClick={() => setActive(null)} className="flex items-center justify-between rounded-md px-4 py-3 text-sm font-medium text-[#343637] hover:bg-[#f7f5f2] hover:text-[#e4002e]">{item.label}<ChevronRight size={14} /></Link>)}
                </div>}
              </div>
            ))}
            <Link href="/helpcenter/" className="px-4 py-3 text-[13px] font-semibold text-[#343637] hover:text-[#e4002e]">Help</Link>
          </nav>
          <div className="hidden items-center gap-5 lg:flex">
            <Link href="/login/" className="text-[13px] font-bold text-[#343637] hover:text-[#e4002e]">Log in</Link>
            <Link href="/register/" className="inline-flex h-11 items-center justify-center rounded-[3px] bg-[#e4002e] px-6 text-[11px] font-extrabold uppercase tracking-[.11em] text-white transition-colors hover:bg-[#bd0026]">Open account</Link>
          </div>
          <button type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="rounded-md p-2 text-[#17191a] hover:bg-[#f5f3ef] lg:hidden">{menuOpen ? <X /> : <Menu />}</button>
        </div>
        {menuOpen && <div className="border-t border-[#e9e7e3] bg-white px-5 py-5 lg:hidden">
          <div className="mx-auto grid max-w-[1320px] gap-5">
            {navGroups.map(group => <div key={group.label}><p className="mb-2 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">{group.label}</p><div className="grid gap-1">{group.items.map(item => <Link key={item.label} href={item.href} onClick={() => setMenuOpen(false)} className="rounded-md py-2 text-sm font-semibold text-[#343637]">{item.label}</Link>)}</div></div>)}
            <Link href="/helpcenter/" onClick={() => setMenuOpen(false)} className="py-2 text-sm font-semibold">Help centre</Link>
            <div className="grid grid-cols-2 gap-3 border-t border-[#e9e7e3] pt-4"><Link href="/login/" onClick={() => setMenuOpen(false)} className="flex h-11 items-center justify-center rounded-[3px] border border-[#d9d7d2] text-xs font-bold">Log in</Link><Link href="/register/" onClick={() => setMenuOpen(false)} className="flex h-11 items-center justify-center rounded-[3px] bg-[#e4002e] text-xs font-extrabold uppercase tracking-wider text-white">Open account</Link></div>
          </div>
        </div>}
      </header>
    </>
  );
}

function MarketVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[620px]">
      <div className="absolute -right-6 -top-6 h-44 w-44 rounded-full bg-[#e4002e]/10 blur-3xl" />
      <div className="relative overflow-hidden rounded-[5px] border border-[#dedbd5] bg-white shadow-[0_28px_80px_rgba(25,25,25,.13)]">
        <div className="flex items-center justify-between border-b border-[#eeece8] px-5 py-4">
          <div><p className="text-[9px] font-extrabold uppercase tracking-[.15em] text-[#858585]">Trading workspace</p><p className="mt-1 text-sm font-extrabold text-[#202223]">Markets at a glance</p></div>
          <span className="rounded-full bg-[#f5f3ef] px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#666]">Preview</span>
        </div>
        <div className="grid grid-cols-[1fr_1fr] gap-3 p-4 sm:p-6">
          <div className="rounded-[4px] bg-[#f7f6f3] p-4">
            <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-[#898989]">Your watchlist</p>
            {["Forex", "Indices", "Commodities", "Crypto"].map((label, i) => <div key={label} className="mt-3 flex items-center justify-between border-b border-[#e8e5df] pb-3 last:border-0 last:pb-0"><span className="text-xs font-bold text-[#343637]">{label}</span><span className="h-2 w-2 rounded-full bg-[#e4002e]" style={{ opacity: .35 + i * .16 }} /></div>)}
          </div>
          <div className="rounded-[4px] bg-[#17191a] p-4 text-white">
            <p className="text-[9px] font-extrabold uppercase tracking-[.14em] text-white/45">Account overview</p>
            <p className="mt-5 text-2xl font-black tracking-tight">Your portfolio</p>
            <p className="mt-2 text-[11px] leading-5 text-white/55">Monitor balances, open positions and account activity in one place.</p>
            <div className="mt-7 flex h-16 items-end gap-1.5" aria-hidden="true">{[28,42,35,58,48,66,54,78,62,88,72,96].map((h,i)=><span key={i} className="flex-1 rounded-t-[2px] bg-[#e4002e]" style={{height:`${h}%`,opacity:.45+i*.045}} />)}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eeece8] px-5 py-4"><span className="text-[10px] text-[#777]">Illustrative interface preview. Market data is displayed only when connected to a provider.</span><Link href="/trading/" className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#e4002e]">Explore platform <ArrowRight size={14} /></Link></div>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">/// {children}</p>;
}

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#202223]">
      <Header />
      <main>
        <section className="overflow-hidden bg-[#f4f2ee]">
          <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 py-16 sm:py-20 lg:grid-cols-[.92fr_1.08fr] lg:px-8 lg:py-24">
            <div>
              <SectionLabel>Your edge in the markets</SectionLabel>
              <h1 className="mt-6 max-w-[650px] text-[clamp(2.8rem,6vw,5.7rem)] font-black leading-[.98] tracking-[-.065em] text-[#17191a]">Trade with clarity.<br /><span className="text-[#e4002e]">Move with purpose.</span></h1>
              <p className="mt-7 max-w-[510px] text-[15px] leading-7 text-[#656869] sm:text-base">Explore global markets with a focused trading experience, clear account tools and access to the platforms and resources that support your strategy.</p>
              <div className="mt-9 flex flex-wrap gap-3"><Link href="/register/" className="inline-flex h-13 items-center gap-3 rounded-[3px] bg-[#e4002e] px-7 py-4 text-[11px] font-extrabold uppercase tracking-[.13em] text-white transition-colors hover:bg-[#bd0026]">Open account <ArrowRight size={15} /></Link><Link href="/markets/" className="inline-flex h-13 items-center gap-3 rounded-[3px] border border-[#c9c6c0] bg-transparent px-7 py-4 text-[11px] font-extrabold uppercase tracking-[.13em] text-[#202223] transition-colors hover:border-[#17191a]">View markets <ArrowUpRight size={15} /></Link></div>
              <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-[11px] font-semibold text-[#737575]"><span className="inline-flex items-center gap-2"><ShieldCheck size={15} className="text-[#e4002e]" /> Account security</span><span className="inline-flex items-center gap-2"><Globe2 size={15} className="text-[#e4002e]" /> Global markets</span><span className="inline-flex items-center gap-2"><Headphones size={15} className="text-[#e4002e]" /> Client support</span></div>
            </div>
            <MarketVisual />
          </div>
        </section>

        <section className="border-b border-[#eceae6] bg-white">
          <div className="mx-auto grid max-w-[1320px] gap-6 px-5 py-9 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
            {[["Global access","Explore multiple asset classes"],["One workspace","Manage your trading activity"],["Platform choice","Web and desktop workflows"],["Client support","Help when you need it"]].map(([title,copy])=><div key={title} className="flex items-start gap-3"><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#f7e6e9] text-[#e4002e]"><Check size={15}/></span><div><p className="text-sm font-extrabold">{title}</p><p className="mt-1 text-xs leading-5 text-[#777]">{copy}</p></div></div>)}
          </div>
        </section>

        <section className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><SectionLabel>Trading products</SectionLabel><h2 className="mt-4 max-w-[650px] text-4xl font-black leading-[1.03] tracking-[-.055em] sm:text-5xl">More ways to access the markets.</h2></div><Link href="/markets/" className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#e4002e]">All markets <ArrowRight size={15}/></Link></div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {products.map(product=><article key={product.title} className="group overflow-hidden border border-[#e8e6e1] bg-white transition-shadow hover:shadow-[0_18px_45px_rgba(0,0,0,.08)]">
                <div className="relative h-[210px] overflow-hidden bg-[#f3f1ed]"><Image src={product.image} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"/></div>
                <div className="p-6"><p className="text-[9px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">{product.eyebrow}</p><h3 className="mt-3 text-[22px] font-black leading-tight tracking-[-.035em]">{product.title}</h3><p className="mt-3 min-h-[52px] text-sm leading-6 text-[#737575]">{product.copy}</p><Link href={product.href} className="mt-6 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.13em] text-[#202223] group-hover:text-[#e4002e]">{product.action}<ArrowRight size={14}/></Link></div>
              </article>)}
            </div>
          </div>
        </section>

        <section className="bg-[#17191a] py-20 text-white sm:py-24">
          <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 lg:grid-cols-[.85fr_1.15fr] lg:px-8">
            <div><SectionLabel>Trading platforms</SectionLabel><h2 className="mt-4 max-w-[530px] text-4xl font-black leading-[1.04] tracking-[-.055em] sm:text-5xl">The tools you need. The flexibility you expect.</h2><p className="mt-6 max-w-[460px] text-sm leading-7 text-white/55">Choose the trading workflow that suits you. Review platform information and access the services enabled for your account.</p><Link href="/trading/" className="mt-8 inline-flex items-center gap-3 rounded-[3px] bg-[#e4002e] px-6 py-4 text-[10px] font-extrabold uppercase tracking-[.13em] text-white hover:bg-[#bd0026]">Explore platforms <ArrowRight size={15}/></Link></div>
            <div className="grid gap-3 sm:grid-cols-2">{platforms.map(({title,copy,icon:Icon,href})=><Link key={title} href={href} className="group border border-white/10 bg-white/[.045] p-6 transition-colors hover:border-[#e4002e]/70 hover:bg-white/[.075]"><Icon size={22} className="text-[#e4002e]"/><h3 className="mt-7 text-lg font-extrabold">{title}</h3><p className="mt-2 min-h-[48px] text-xs leading-6 text-white/50">{copy}</p><span className="mt-5 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-white/80 group-hover:text-white">Learn more <ArrowUpRight size={13}/></span></Link>)}</div>
          </div>
        </section>

        <section className="bg-[#f4f2ee] py-20 sm:py-24">
          <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 lg:grid-cols-[1fr_1fr] lg:px-8">
            <div className="relative min-h-[320px] overflow-hidden rounded-[4px] bg-[#e9e5de] sm:min-h-[420px]"><Image src="/images/promo-select.jpg" alt="AxiTrades Select programme visual" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover"/></div>
            <div><SectionLabel>Trader development</SectionLabel><h2 className="mt-4 text-4xl font-black leading-[1.04] tracking-[-.055em] sm:text-5xl">Build consistency. Develop your edge.</h2><p className="mt-6 text-sm leading-7 text-[#666a6b]">Explore the Axi Select programme information, understand its progression framework and review the eligibility requirements before applying.</p><ul className="mt-7 grid gap-3 text-sm font-semibold text-[#454849]"><li className="flex items-center gap-3"><Check size={16} className="text-[#e4002e]"/> Programme information and eligibility</li><li className="flex items-center gap-3"><Check size={16} className="text-[#e4002e]"/> Progression and performance framework</li><li className="flex items-center gap-3"><Check size={16} className="text-[#e4002e]"/> Account support and guidance</li></ul><Link href="/copy-trading/" className="mt-8 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-[#e4002e]">Explore trader programmes <ArrowRight size={15}/></Link></div>
          </div>
        </section>

        <section className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]"><div><SectionLabel>Support and education</SectionLabel><h2 className="mt-4 text-4xl font-black leading-[1.04] tracking-[-.055em] sm:text-5xl">Make informed decisions.</h2><p className="mt-5 max-w-sm text-sm leading-7 text-[#737575]">Find account guidance, platform help and educational resources to help you understand the tools available.</p></div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[{title:"Help centre",copy:"Answers to common account and platform questions.",href:"/helpcenter/",icon:CircleHelp},{title:"Market insights",copy:"Explore market-related resources and analysis.",href:"/help/",icon:ChartNoAxesCombined},{title:"Account and funding",copy:"Review account access and funding workflows.",href:"/deposit/",icon:WalletCards},{title:"Contact support",copy:"Find the available support channels.",href:"/helpcenter/",icon:Headphones}].map(({title,copy,href,icon:Icon})=><Link key={title} href={href} className="flex gap-4 border border-[#e8e6e1] p-5 transition-colors hover:border-[#e4002e]"><span className="grid h-10 w-10 shrink-0 place-items-center bg-[#f8e9ec] text-[#e4002e]"><Icon size={19}/></span><span><span className="block text-sm font-extrabold">{title}</span><span className="mt-1 block text-xs leading-5 text-[#777]">{copy}</span><span className="mt-3 inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-[#e4002e]">Explore <ArrowRight size={12}/></span></span></Link>)}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#e4002e] py-14 text-white sm:py-16">
          <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-7 px-5 sm:flex-row sm:items-center lg:px-8"><div><p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-white/75">Get started</p><h2 className="mt-3 max-w-[650px] text-3xl font-black leading-tight tracking-[-.045em] sm:text-4xl">Take the next step in your trading journey.</h2></div><Link href="/register/" className="inline-flex shrink-0 items-center gap-3 rounded-[3px] bg-white px-7 py-4 text-[10px] font-extrabold uppercase tracking-[.13em] text-[#202223] transition-colors hover:bg-[#f4f2ee]">Open an account <ArrowRight size={15}/></Link></div>
        </section>
      </main>

      <footer className="bg-[#17191a] text-white">
        <div className="mx-auto max-w-[1320px] px-5 py-14 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div><Brand/><p className="mt-5 max-w-[300px] text-xs leading-6 text-white/45">AxiTrades provides account tools and market access through the services configured for this platform.</p></div>
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-white/45">Trading</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/75"><Link href="/markets/" className="hover:text-white">Markets</Link><Link href="/trading/" className="hover:text-white">Trading platform</Link><Link href="/copy-trading/" className="hover:text-white">Copy trading</Link></div></div>
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-white/45">Your account</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/75"><Link href="/register/" className="hover:text-white">Open account</Link><Link href="/login/" className="hover:text-white">Log in</Link><Link href="/deposit/" className="hover:text-white">Funding</Link></div></div>
            <div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-white/45">Support</p><div className="mt-5 grid gap-3 text-xs font-semibold text-white/75"><Link href="/helpcenter/" className="hover:text-white">Help centre</Link><Link href="/help/" className="hover:text-white">Insights</Link><Link href="/helpcenter/" className="hover:text-white">Contact</Link></div></div>
          </div>
          <div className="mt-12 border-t border-white/10 pt-7"><p className="max-w-[1000px] text-[10px] leading-5 text-white/40">Risk disclosure: Contracts for difference and other leveraged products are complex instruments and carry a high risk of losing money rapidly due to leverage. They may not be suitable for all investors. Consider whether you understand how these products work and whether you can afford the risk of losing your capital. This website must display the legal entity, licence and jurisdiction details applicable to the actual service provider before accepting clients.</p><div className="mt-6 flex flex-col justify-between gap-3 text-[10px] text-white/35 sm:flex-row"><span>© {new Date().getFullYear()} AxiTrades. All rights reserved.</span><span>Risk disclosure · Privacy · Terms</span></div></div>
        </div>
      </footer>
      <LiveChatBot />
    </div>
  );
}
