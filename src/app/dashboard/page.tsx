"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, ShieldCheck, Wallet } from "lucide-react";
import { AxiAppShell } from "@/components/AxiAppShell";
import { apiFetch } from "@/lib/client-auth";
import { formatMoney } from "@/lib/backend";
import { fetchQuotes, type NormalizedQuote } from "@/lib/quotes";

type Account = { id: string; kycStatus: string; currency: string; balance: number; equity: number; freeMargin: number; name: string; firstName: string | null };
type TradeRow = { id: string; symbol: string; type: string; volume: number; openPrice: number; currentPrice: number; profit: number; openedAt: string; stopLoss?: number | null; takeProfit?: number | null };

const QUICK_SYMBOLS = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "US500", "NAS100", "BTCUSD", "USOIL"];
const POLL_MS = 8_000;

export default function DashboardPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [trades, setTrades] = useState<TradeRow[]>([]);
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [quotes, setQuotes] = useState<NormalizedQuote[]>([]);
  const [executionEnabled, setExecutionEnabled] = useState(false);
  const [kycStatus, setKycStatus] = useState("not_started");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hideBalance, setHideBalance] = useState(false);
  // Resume prompt: a half-onboarded account is pointed back at the wizard from
  // the dashboard, whichever page it landed on after signing in.
  const [onboarding, setOnboarding] = useState<{ remaining: string[]; resumeUrl: string | null; done: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      const [meRes, tradeRes] = await Promise.all([apiFetch("/api/auth/me/"), apiFetch("/api/trades/")]);
      if (meRes.status === 401) { window.location.assign("/login/?redirect=/dashboard/"); return; }
      const me = await meRes.json();
      setAccount(me.user);
      setKycStatus(me.user?.kycStatus || "not_started");
      if (tradeRes.ok) {
        const tradeData = await tradeRes.json();
        setTrades(tradeData.trades || []);
        setExecutionEnabled(Boolean(tradeData.executionEnabled));
      }
      const portfolio = await apiFetch("/api/user/portfolio/");
      if (portfolio.ok) {
        const data = await portfolio.json();
        setTransactions(data.transactions || []);
      }
    } catch {
      setError("We could not load your account. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      const next = await fetchQuotes();
      if (!cancelled) setQuotes(next);
    };
    void tick();
    const timer = window.setInterval(() => void tick(), POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  const currency = account?.currency || "USD";
  const balance = Number(account?.balance ?? 0);
  const equity = Number(account?.equity ?? balance);
  const freeMargin = Number(account?.freeMargin ?? 0);
  const floatPnl = trades.reduce((sum, trade) => sum + Number(trade.profit || 0), 0);

  const featured = useMemo(() => {
    const map = new Map(quotes.map((q) => [q.symbol, q]));
    return QUICK_SYMBOLS.map((symbol) => map.get(symbol)).filter(Boolean) as NormalizedQuote[];
  }, [quotes]);

  if (loading) {
    // A skeleton, not a spinner: this is the server-rendered first paint, so it
    // should already look like the dashboard that is about to replace it.
    return (
      <div className="min-h-screen bg-[#f9f9f9]">
        <section className="bg-[#090a0d] px-4 py-8 text-white sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1400px]">
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/45">Client portal</p>
            <h1 className="mt-2 text-[28px] font-extrabold tracking-[-.03em]">Your dashboard</h1>
            <p className="mt-2 text-[13px] text-white/55">Loading your balance, positions and watchlist…</p>
          </div>
        </section>
        <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["Balance", "Equity", "Free margin", "Floating P&L"].map((label) => (
              <div key={label} className="rounded-[4px] border border-[#eef0f1] bg-white p-5">
                <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#939699]">{label}</p>
                <div className="mt-3 h-6 w-24 animate-pulse rounded bg-[#eef0f1]" />
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <div className="h-64 animate-pulse rounded-[4px] border border-[#eef0f1] bg-white" />
            <div className="h-64 animate-pulse rounded-[4px] border border-[#eef0f1] bg-white" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <AxiAppShell active="Home">
      <section className="bg-[#090a0d] text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-6 px-4 py-8 sm:px-6 lg:px-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/45">Client portal</p>
            <h1 className="mt-2 text-[28px] font-extrabold tracking-[-.03em]">Welcome back, {account?.firstName || account?.name || "trader"}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-[14px] font-medium ${kycStatus === "verified" ? "bg-[#0f9d58]/20 text-[#5fd08c]" : kycStatus === "pending" ? "bg-[#f5c842]/20 text-[#f0cf6a]" : "bg-white/10 text-white/60"}`}>
                KYC {kycStatus.replace("_", " ")}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-[14px] font-medium ${executionEnabled ? "bg-[#0f9d58]/20 text-[#5fd08c]" : "bg-white/10 text-white/60"}`}>
                Execution {executionEnabled ? "enabled" : "not configured"}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/deposit/" className="rounded-[6px] bg-[#e4002e] px-5 py-3 text-[14px] font-medium text-white hover:bg-[#b20024]">Add funds</Link>
            <Link href="/dashboard/security/" className="rounded-[3px] border border-white/25 px-5 py-3 text-[14px] font-medium text-white hover:border-white/60">Security</Link>
            <Link href="/trading/" className="rounded-[3px] border border-white/25 px-5 py-3 text-[14px] font-medium text-white hover:border-white/60">Trade</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-6 lg:px-8">
        {error && <div className="mb-5 rounded-[3px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[13px] text-[#9f1722]">{error}</div>}

        {onboarding && !onboarding.done && onboarding.resumeUrl && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#e4002e]/25 bg-[#fdf7f8] px-4 py-3">
            <div>
              <p className="text-[12px] font-bold text-[#131315]">Finish setting up your account</p>
              <p className="mt-0.5 text-[11.5px] text-[#54595e]">
                {onboarding.remaining.length ? onboarding.remaining.join(" · ") : "One last step to unlock funding."}
              </p>
            </div>
            <Link href={onboarding.resumeUrl} className="rounded-[3px] bg-[#e4002e] px-4 py-2 text-[11px] font-extrabold uppercase tracking-[.1em] text-white hover:bg-[#c4002a]">
              Continue setup
            </Link>
          </div>
        )}

        {kycStatus !== "verified" && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#f0dfb5] bg-[#fff9ed] px-4 py-3">
            <p className="text-[12px] font-semibold text-[#8a6d00]">
              {kycStatus === "pending" ? "Your identity documents are under review. Trading unlocks after approval." : "Verify your identity to unlock live trading and withdrawals."}
            </p>
            <Link href="/verify/" className="text-[14px] font-medium text-[#e4002e]">Go to verification</Link>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Balance", value: formatMoney(balance, currency), eye: true },
            { label: "Equity", value: formatMoney(equity, currency) },
            { label: "Free margin", value: formatMoney(freeMargin, currency) },
            { label: "Open P/L", value: formatMoney(floatPnl, currency), tone: floatPnl > 0 ? "up" : floatPnl < 0 ? "down" : "" },
          ].map((card) => (
            <div key={card.label} className="rounded-[3px] border border-[#eef0f1] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-medium text-[#54595e]">{card.label}</span>
                {card.eye && (
                  <button type="button" onClick={() => setHideBalance((v) => !v)} className="text-[10px] font-bold uppercase text-[#939699] hover:text-[#e4002e]">
                    {hideBalance ? "Show" : "Hide"}
                  </button>
                )}
              </div>
              <p className={`mt-2.5 font-mono text-[22px] font-extrabold tabular-nums ${card.tone === "up" ? "text-[#0f9d58]" : card.tone === "down" ? "text-[#e4002e]" : ""}`}>
                {card.eye && hideBalance ? "••••" : card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <section className="rounded-[3px] border border-[#eef0f1] bg-white">
            <div className="flex items-center justify-between border-b border-[#eef0f1] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-extrabold">Open positions</h2>
                <p className="mt-0.5 text-[11px] text-[#54595e]">Written only from broker-confirmed fills</p>
              </div>
              <Link href="/positions/" className="text-[14px] font-medium text-[#e4002e]">All positions</Link>
            </div>
            {trades.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <Wallet className="mx-auto h-7 w-7 text-[#c3c5c5]" />
                <p className="mt-3 text-[13px] font-extrabold">No open positions</p>
                <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-5 text-[#54595e]">
                  {executionEnabled ? "Positions appear here after a broker-confirmed execution." : "Execution is not configured in this deployment, so orders cannot open positions yet."}
                </p>
                <Link href="/markets/" className="mt-5 inline-flex rounded-[6px] bg-[#131315] px-5 py-3 text-[14px] font-medium text-white">Explore markets</Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-[#f9f9f9] text-[14px] font-medium text-[#54595e]">
                      <th className="px-5 py-3">Instrument</th><th className="px-5 py-3">Side</th><th className="px-5 py-3 text-right">Size</th>
                      <th className="px-5 py-3 text-right">Open</th><th className="px-5 py-3 text-right">P/L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((trade) => (
                      <tr key={trade.id} className="border-t border-[#eef0f1]">
                        <td className="px-5 py-3.5 text-[12px] font-extrabold">{trade.symbol}</td>
                        <td className="px-5 py-3.5 text-[12px] font-semibold uppercase text-[#54595e]">{trade.type}</td>
                        <td className="px-5 py-3.5 text-right font-mono text-[12px] tabular-nums">{trade.volume}</td>
                        <td className="px-5 py-3.5 text-right font-mono text-[12px] tabular-nums">{trade.openPrice}</td>
                        <td className={`px-5 py-3.5 text-right font-mono text-[12px] font-bold tabular-nums ${Number(trade.profit) >= 0 ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>{formatMoney(Number(trade.profit || 0), currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-[3px] border border-[#eef0f1] bg-white">
            <div className="flex items-center justify-between border-b border-[#eef0f1] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-extrabold">Watchlist</h2>
                <p className="mt-0.5 text-[11px] text-[#54595e]">Live provider prices</p>
              </div>
              <Link href="/markets/" className="text-[14px] font-medium text-[#e4002e]">All</Link>
            </div>
            {featured.length === 0 ? (
              <p className="px-5 py-8 text-[12px] text-[#54595e]">Live prices are unavailable right now.</p>
            ) : (
              <div className="divide-y divide-[#eef0f1]">
                {featured.slice(0, 7).map((quote) => (
                  <Link key={quote.symbol} href={`/trading/?symbol=${quote.symbol}`} className="flex items-center justify-between px-5 py-3 hover:bg-[#f9f9f9]">
                    <span className="text-[12px] font-extrabold">{quote.symbol}</span>
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-[12px] tabular-nums text-[#242528]">{quote.price.toFixed(quote.price < 10 ? 5 : 2)}</span>
                      <span className={`font-mono text-[11px] font-bold tabular-nums ${quote.changePercent >= 0 ? "text-[#0f9d58]" : "text-[#e4002e]"}`}>
                        {quote.changePercent >= 0 ? "+" : ""}{quote.changePercent.toFixed(2)}%
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-5 rounded-[3px] border border-[#eef0f1] bg-white">
          <div className="flex items-center justify-between border-b border-[#eef0f1] px-5 py-4">
            <div>
              <h2 className="text-[15px] font-extrabold">Recent activity</h2>
              <p className="mt-0.5 text-[11px] text-[#54595e]">Funding requests and account transactions</p>
            </div>
            <Link href="/wallet/" className="text-[14px] font-medium text-[#e4002e]">Wallet</Link>
          </div>
          {transactions.length === 0 ? (
            <p className="px-5 py-8 text-[12px] text-[#54595e]">No account transactions yet.</p>
          ) : (
            <div className="divide-y divide-[#eef0f1]">
              {transactions.slice(0, 5).map((tx) => (
                <div key={String(tx.id)} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-[12px] font-extrabold capitalize">{String(tx.type)}</p>
                    <p className="text-[10px] text-[#939699]">{String(tx.method)} · {new Date(String(tx.createdAt)).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[12px] font-bold tabular-nums">{formatMoney(Number(tx.amount), String(tx.currency || currency))}</p>
                    <p className="text-[14px] font-medium text-[#939699]">{String(tx.status)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-[3px] border border-[#eef0f1] bg-[#f9f9f9] p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0f9d58]" />
            <div>
              <p className="text-[12px] font-extrabold">Server-side account controls</p>
              <p className="mt-1 text-[11px] leading-5 text-[#54595e]">Balances change only through reviewed, audited transactions. A suspended account loses access immediately.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-[3px] border border-[#eef0f1] bg-[#f9f9f9] p-5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b97b12]" />
            <div>
              <p className="text-[12px] font-extrabold">Execution gate</p>
              <p className="mt-1 text-[11px] leading-5 text-[#54595e]">
                {executionEnabled ? "Orders route to the configured broker gateway; the app records a fill only when the broker confirms it." : "No broker gateway is configured, so trading stays disabled rather than showing simulated fills."}
              </p>
            </div>
          </div>
        </div>

        {kycStatus === "verified" && executionEnabled && (
          <p className="mt-4 flex items-center gap-2 text-[11px] text-[#0f7a44]"><Check className="h-3.5 w-3.5" /> Your account is verified and ready to trade.</p>
        )}
        <p className="mt-6 flex items-center gap-1.5 text-[10px] text-[#939699]">
          Trading leveraged products carries a high risk of loss. <Link href="/legal/#risk" className="underline">Risk disclosure</Link>
          <ArrowRight className="h-3 w-3" />
        </p>
      </div>
    </AxiAppShell>
  );
}
