"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, CircleHelp, LayoutDashboard, LineChart, LogOut, Menu, Settings, ShieldCheck, Star, TrendingUp, Wallet, WalletCards, Layers3 } from "lucide-react";

const primary = [
  { label: "Home", href: "/dashboard/", icon: LayoutDashboard },
  { label: "Markets", href: "/markets/", icon: LineChart },
  { label: "Trade", href: "/trading/", icon: TrendingUp },
  { label: "Positions", href: "/positions/", icon: WalletCards },
  { label: "Wallet", href: "/wallet/", icon: Wallet },
];

export function AxiWordmark({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" aria-label="Axi home" className="inline-flex items-center gap-2">
      <span className="axi-mark" aria-hidden="true"><i /><i /><i /></span>
      <span className={`text-[27px] font-black tracking-[-0.08em] ${dark ? "text-white" : "text-[#131315]"}`}>axi</span>
    </Link>
  );
}

export function AxiAppShell({ children, active = "Home" }: { children: React.ReactNode; active?: string }) {
  const router = useRouter();
  async function handleLogout() {
    // Revokes the server-side session, then clears the cookie.
    try { await fetch("/api/auth/logout/", { method: "POST", credentials: "include" }); } catch { /* offline */ }
    try { localStorage.removeItem("axi_user"); } catch { /* storage blocked */ }
    router.replace("/login/");
  }
  return (
    <div className="min-h-screen bg-[#eef0f1] pb-16 text-[#131315] lg:pb-0">
      <header className="sticky top-0 z-50 border-b border-[#e5e9ec] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[70px] max-w-[1500px] items-center gap-5 px-4 sm:px-6 lg:px-8">
          <AxiWordmark />
          <nav className="hidden flex-1 items-center gap-1 xl:flex">
            {primary.map(({ label, href, icon: Icon }) => (
              <Link key={label} href={href} className={`flex items-center gap-2 rounded-md px-3.5 py-2.5 text-xs font-bold transition ${active === label ? "bg-[#f9f9f9] text-[#e4002e]" : "text-[#66696a] hover:bg-[#f9f9f9] hover:text-[#131315]"}`}>
                <Icon className="h-4 w-4" />{label}
              </Link>
            ))}
          </nav>
          <Link href="/watchlist/" className={`hidden items-center gap-2 rounded-md px-3.5 py-2.5 text-xs font-bold xl:flex ${active === "Watchlist" ? "bg-[#f9f9f9] text-[#e4002e]" : "text-[#66696a] hover:bg-[#f9f9f9] hover:text-[#131315]"}`}>
            <Star className="h-4 w-4" />Watchlist
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/deposit/" className="hidden rounded-md bg-[#e4002e] px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-white xl:inline-flex">Add funds</Link>
            <Link href="/helpcenter/" aria-label="Help" className="hidden rounded-full p-2.5 text-[#54595e] hover:bg-[#f9f9f9] sm:block"><CircleHelp className="h-5 w-5" /></Link>
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-[#e5e9ec] px-2 py-1.5 text-xs font-bold hover:bg-[#f9f9f9]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#131315] text-white">A</span><ChevronDown className="h-3.5 w-3.5 text-[#54595e]" /></summary>
              <div className="absolute right-0 top-12 w-60 rounded-lg border border-[#e5e9ec] bg-white p-2 shadow-xl">
                <Link href="/accounts/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold hover:bg-[#f9f9f9]"><Layers3 className="h-4 w-4" />My Accounts</Link>
                <Link href="/deposit/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold hover:bg-[#f9f9f9]"><WalletCards className="h-4 w-4" />Funding & history</Link>
                <Link href="/dashboard/security/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold hover:bg-[#f9f9f9]"><ShieldCheck className="h-4 w-4" />Account security</Link>
                <Link href="/settings/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold hover:bg-[#f9f9f9]"><Settings className="h-4 w-4" />Settings</Link>
                <Link href="/helpcenter/" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold hover:bg-[#f9f9f9]"><CircleHelp className="h-4 w-4" />Customer Support</Link>
                <button type="button" onClick={() => void handleLogout()} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-xs font-semibold text-[#e4002e] hover:bg-[#fff5f5]"><LogOut className="h-4 w-4" />Log out</button>
              </div>
            </details>
            <Link href="/accounts/" className="rounded-md p-2.5 text-[#131315] xl:hidden" aria-label="Open account navigation"><Menu className="h-5 w-5" /></Link>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <nav aria-label="Primary mobile navigation" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-[#e5e9ec] bg-white/98 px-1 py-2 backdrop-blur lg:hidden">
        {primary.map(({ label, href, icon: Icon }) => (
          <Link key={label} href={href} className={`flex flex-col items-center gap-1 rounded-md py-2 text-[9px] font-extrabold uppercase tracking-wide ${active === label ? "text-[#e4002e]" : "text-[#54595e]"}`}><Icon className="h-4 w-4" />{label}</Link>
        ))}
      </nav>
      <div className="border-t border-[#e5e9ec] bg-white px-4 py-5 text-center text-[10px] text-[#54595e]">Trading involves risk. Review the applicable terms and risk disclosures before trading.</div>
    </div>
  );
}
