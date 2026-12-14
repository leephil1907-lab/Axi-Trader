"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Menu, X } from "lucide-react";
import { AxiMark } from "@/components/SiteChrome";
import { CATEGORIES, INSTRUMENT_INFO, instrumentsIn } from "@/lib/markets-catalogue";
import { useLiveMarkets } from "@/lib/useLiveMarkets";
import AssetIcon from "@/components/AssetIcon";

/**
 * Primary navigation.
 *
 * The reference site's dropdowns open on hover, stay open while the pointer
 * moves inside them, and are operable from the keyboard. This implementation
 * does all of that plus the parts a marketing screenshot never shows:
 *
 *  - click/tap toggles, so it works on a touch device without a hover state;
 *  - Escape closes and returns focus to the trigger;
 *  - clicking outside, or navigating, closes;
 *  - ArrowDown/ArrowUp move between menu items, Home/End jump, Tab closes;
 *  - a real `aria-expanded`/`aria-controls` relationship, not a CSS-only
 *    `group-hover` (which assistive tech and touch users cannot operate).
 *
 * A small close delay stops the panel vanishing while the pointer crosses the
 * gap between the trigger and the panel.
 */

type NavChild = { label: string; href: string; note?: string; description?: string };
type NavGroup = { label: string; href: string; children?: NavChild[]; wide?: boolean };

const NAV: NavGroup[] = [
  {
    label: "Markets",
    href: "/trade/markets/",
    wide: true,
    children: [
      { label: "All markets", href: "/trade/markets/", note: `${INSTRUMENT_INFO.length} instruments`, description: "Every instrument this deployment prices." },
      ...CATEGORIES.map((category) => ({
        label: category.label,
        href: `/trade/markets/${category.slug}/`,
        note: `${instrumentsIn(category.id).length} ${category.unit}`,
        description: category.blurb,
      })),
      { label: "Live screener", href: "/markets/", description: "Sort the whole book by move, spread and symbol." },
    ],
  },
  {
    label: "Trade",
    href: "/trade/",
    children: [
      { label: "Trade overview", href: "/trade/", description: "Markets, costs and execution in one place." },
      { label: "Account types", href: "/trading-accounts/", description: "Compare Standard and Premium terms." },
      { label: "Free demo account", href: "/demo-account/", description: "Try the order ticket on live prices." },
      { label: "Funded trader program", href: "/funded-trader-program/", description: "Trade allocated capital when your edge holds." },
      { label: "Trading platforms", href: "/trading-platforms/", description: "Web, MT4, MT5 and copy trading." },
      { label: "Copy trading", href: "/copy-trading/", description: "Follow a provider on your own account." },
      { label: "MCP integration", href: "/trading-platforms/mcp/", description: "Drive your account from an AI client." },
      { label: "Trading tools", href: "/trading-tools/", description: "Calculators, holidays and sessions." },
    ],
  },
  {
    label: "Education",
    href: "/learn/",
    children: [
      { label: "Education tracks", href: "/learn/", description: "Structured lessons from first order to risk." },
      { label: "Blog", href: "/blog/", description: "Analysis and explainers from the desk." },
      { label: "Getting started", href: "/getting-started/", description: "Open, verify and fund in order." },
      { label: "Help centre", href: "/helpcenter/", description: "Answers to the questions support gets most." },
      { label: "Platform tour", href: "/tour/", description: "Click through every screen before you sign up." },
    ],
  },
  {
    label: "Partnerships",
    href: "/partnerships/",
    children: [
      { label: "Partner programmes", href: "/partnerships/", description: "Introducing broker and affiliate terms." },
      { label: "Sponsorship", href: "/company/sponsorship/", description: "What we sponsor, and what it does not mean." },
      { label: "Contact the team", href: "/contact/", description: "Reach partnerships directly." },
    ],
  },
  {
    label: "Our Company",
    href: "/about/",
    children: [
      { label: "About Axi", href: "/about/", description: "Who operates this deployment." },
      { label: "Why Axi", href: "/#why", description: "The platform's positioning, plainly." },
      { label: "Funding methods", href: "/funding/", description: "Payment rails enabled in your region." },
      { label: "Legal documentation", href: "/legal/", description: "Client agreement, privacy, risk warning." },
      { label: "Contact us", href: "/contact/", description: "Support and compliance contacts." },
    ],
  },
];

const TICKER_SYMBOLS = ["EURUSD", "GBPUSD", "XAUUSD", "BTCUSD", "US500", "NAS100"];

/** Live quotes inside the Markets panel — real numbers, or an honest empty state. */
function NavPrices({ onNavigate }: { onNavigate: () => void }) {
  const { quotes, live, loading, error } = useLiveMarkets(20_000);
  const shown = TICKER_SYMBOLS.map((symbol) => quotes.find((quote) => quote.symbol === symbol)).filter(
    (quote): quote is NonNullable<typeof quote> => Boolean(quote),
  );

  if (loading && !shown.length) {
    return (
      <div className="mt-4 grid grid-cols-2 gap-1">
        {TICKER_SYMBOLS.slice(0, 4).map((symbol) => (
          <div key={symbol} className="h-8 animate-pulse rounded-[3px] bg-[#f4f5f6]" />
        ))}
      </div>
    );
  }

  if (!shown.length) {
    return (
      <p className="mt-4 text-[11px] leading-5 text-[#939699]">
        {error || "Live prices are unavailable right now."}{" "}
        <Link href="/markets/" onClick={onNavigate} className="font-semibold text-[#e4002e]">
          Open the screener
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-4 border-t border-[#eef0f1] pt-3">
      <p className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[.16em] text-[#939699]">
        <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-[#0f9d58]" : "bg-[#b97b12]"}`} />
        {live ? "Live markets" : "Prices not updating"}
      </p>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {shown.slice(0, 4).map((quote) => {
          const up = quote.changePercent >= 0;
          return (
            <li key={quote.symbol}>
              <Link
                href={`/trade/markets/${INSTRUMENT_INFO.find((item) => item.symbol === quote.symbol)?.category ?? "forex"}/${quote.symbol.toLowerCase()}/`}
                onClick={onNavigate}
                className="flex items-center gap-1.5 rounded-[3px] px-1 py-1 hover:bg-[#f9f9f9]"
              >
                <AssetIcon symbol={quote.symbol} size={16} />
                <span className="min-w-0 flex-1 truncate font-mono text-[10px] font-bold">{quote.symbol}</span>
                <span className={`text-[9.5px] font-bold tabular-nums ${up ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                  {up ? "+" : ""}{quote.changePercent.toFixed(2)}%
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SiteHeader({ active }: { active?: string }) {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSub, setMobileSub] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const panels = useRef<Record<string, HTMLDivElement | null>>({});

  const closeAll = useCallback(() => {
    setOpenMenu(null);
    setHovered(null);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  }, []);

  // Close everything whenever the route changes.
  useEffect(() => {
    closeAll();
    setMobileOpen(false);
    setMobileSub(null);
  }, [pathname, closeAll]);

  // Lock body scroll while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  // Escape closes whichever surface is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (openMenu) {
        const label = openMenu;
        closeAll();
        triggers.current[label]?.focus();
      } else if (mobileOpen) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openMenu, mobileOpen, closeAll]);

  // Click outside closes the desktop panel.
  useEffect(() => {
    if (!openMenu) return;
    const panel = panels.current[openMenu];
    const trigger = triggers.current[openMenu];
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel?.contains(target) || trigger?.contains(target)) return;
      closeAll();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openMenu, closeAll]);

  const scheduleClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setHovered(null), 140);
  };
  const cancelClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
  };

  const visible = hovered ?? openMenu;

  const onTriggerKeyDown = (label: string, event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpenMenu(label);
      setHovered(null);
      window.setTimeout(() => {
        const first = panels.current[label]?.querySelector<HTMLAnchorElement>("a");
        first?.focus();
      }, 20);
    }
  };

  const onPanelKeyDown = (label: string, event: React.KeyboardEvent) => {
    const items = Array.from(panels.current[label]?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
    const index = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      closeAll();
    }
  };

  const isActive = (group: NavGroup) =>
    active === group.label ||
    (group.href !== "/#" && pathname !== "/" && pathname.startsWith(group.href.split("#")[0]) && group.href.split("#")[0].length > 1);

  return (
    <header className="sticky top-0 z-50 border-b border-[#eef0f1] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-[62px] max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:h-[70px] lg:px-10">
        <Link href="/" aria-label="Axi home" className="shrink-0">
          <AxiMark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
          {NAV.map((group) => {
            const open = visible === group.label;
            const current = isActive(group);
            return (
              <div
                key={group.label}
                className="relative"
                onMouseEnter={() => {
                  if (!group.children) return;
                  cancelClose();
                  setHovered(group.label);
                }}
                onMouseLeave={() => {
                  if (!group.children) return;
                  scheduleClose();
                }}
              >
                {group.children ? (
                  <button
                    type="button"
                    ref={(node) => { triggers.current[group.label] = node; }}
                    aria-expanded={open}
                    aria-controls={`nav-panel-${group.label}`}
                    aria-haspopup="true"
                    onClick={() => setOpenMenu((value) => (value === group.label ? null : group.label))}
                    onKeyDown={(event) => onTriggerKeyDown(group.label, event)}
                    className={`flex items-center gap-1 rounded-[6px] px-3 py-2 text-[15.5px] font-medium transition ${
                      open || current ? "text-[#e4002e]" : "text-[#131315] hover:text-[#54595e]"
                    }`}
                  >
                    {group.label}
                    <ChevronDown className={`h-3 w-3 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                ) : (
                  <Link href={group.href} className="rounded-[6px] px-3 py-2 text-[15.5px] font-medium">
                    {group.label}
                  </Link>
                )}

                {group.children && open && (
                  <div
                    id={`nav-panel-${group.label}`}
                    ref={(node) => { panels.current[group.label] = node; }}
                    onKeyDown={(event) => onPanelKeyDown(group.label, event)}
                    onMouseEnter={cancelClose}
                    onMouseLeave={scheduleClose}
                    className={`absolute left-0 top-[calc(100%+6px)] animate-[navIn_.14s_ease-out] rounded-[8px] border border-[#eef0f1] bg-white p-2 shadow-[0_16px_44px_rgba(9,10,13,.14)] ${
                      group.wide ? "w-[620px]" : "w-[320px]"
                    }`}
                  >
                    <div className={group.wide ? "grid grid-cols-2 gap-1" : "grid gap-0.5"}>
                      {group.children.map((child) => (
                        <Link
                          key={`${child.label}-${child.href}`}
                          href={child.href}
                          onClick={closeAll}
                          className="group flex items-start justify-between gap-3 rounded-[6px] px-3 py-2.5 transition hover:bg-[#f9f9f9]"
                        >
                          <span className="min-w-0">
                            <span className="flex items-center gap-2 text-[13.5px] font-medium text-[#131315] group-hover:text-[#e4002e]">
                              {child.label}
                            </span>
                            {child.description && (
                              <span className="mt-0.5 block text-[11px] leading-4 text-[#939699]">{child.description}</span>
                            )}
                          </span>
                          {child.note && (
                            <span className="mt-0.5 shrink-0 text-[9.5px] font-bold tabular-nums text-[#b4b6b6]">{child.note}</span>
                          )}
                        </Link>
                      ))}
                    </div>
                    {group.label === "Markets" && <NavPrices onNavigate={closeAll} />}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/markets/"
            className="hidden items-center gap-1.5 rounded-[6px] px-2.5 py-2 text-[13.5px] font-semibold text-[#393b40] hover:bg-[#f4f5f6] lg:flex"
          >
            <Globe className="h-3.5 w-3.5" /> EN
          </Link>
          <Link href="/login/" className="hidden rounded-[6px] bg-[#eef0f1] px-4 py-2.5 text-[13.5px] font-medium text-[#131315] transition hover:bg-[#e5e9ec] sm:block">
            Login
          </Link>
          <Link href="/register/" className="hidden rounded-[6px] bg-[#e4002e] px-4 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-[#b20024] sm:block">
            Open Account
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((value) => !value)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            className="grid h-10 w-10 place-items-center rounded-[6px] hover:bg-[#f4f5f6] xl:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer: accordion groups, one open at a time, full-height scroll. */}
      {mobileOpen && (
        <div id="mobile-nav" className="fixed inset-x-0 top-[62px] z-40 max-h-[calc(100dvh-62px)] overflow-y-auto border-t border-[#eef0f1] bg-white xl:hidden">
          <div className="px-4 py-3 sm:px-6">
            {NAV.map((group) => {
              const expanded = mobileSub === group.label;
              return (
                <div key={group.label} className="border-b border-[#eef0f1] last:border-b-0">
                  <div className="flex items-stretch">
                    <Link
                      href={group.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 py-3.5 text-[15px] font-bold text-[#131315]"
                    >
                      {group.label}
                    </Link>
                    {group.children && (
                      <button
                        type="button"
                        aria-label={`${expanded ? "Collapse" : "Expand"} ${group.label} links`}
                        aria-expanded={expanded}
                        onClick={() => setMobileSub(expanded ? null : group.label)}
                        className="grid w-11 place-items-center text-[#77797a]"
                      >
                        <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                      </button>
                    )}
                  </div>
                  {group.children && expanded && (
                    <ul className="pb-3 pl-1">
                      {group.children.map((child) => (
                        <li key={`${child.label}-${child.href}`}>
                          <Link
                            href={child.href}
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center justify-between gap-3 rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#54595e] active:bg-[#f4f5f6]"
                          >
                            <span>{child.label}</span>
                            {child.note && <span className="text-[10px] font-bold tabular-nums text-[#b4b6b6]">{child.note}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {group.label === "Markets" && expanded && (
                    <div className="pb-4 pl-3 pr-3">
                      <NavPrices onNavigate={() => setMobileOpen(false)} />
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mt-4 grid grid-cols-2 gap-2 pb-6">
              <Link href="/login/" onClick={() => setMobileOpen(false)} className="rounded-[6px] bg-[#eef0f1] py-3 text-center text-[14px] font-medium text-[#131315]">
                Login
              </Link>
              <Link href="/register/" onClick={() => setMobileOpen(false)} className="rounded-[6px] bg-[#e4002e] py-3 text-center text-[14px] font-medium text-white">
                Open account
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
