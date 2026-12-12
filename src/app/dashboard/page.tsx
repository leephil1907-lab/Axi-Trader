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
    return <div className="grid min-h-screen place-items-center bg-[#f6f4f0]"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[#e4002e] border-t-transparent" /></div>;
  }

  return (
    <AxiAppShell active="Home">
      <section className="bg-[#0b0b0c] text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-6 px-4 py-8 sm:px-6 lg:px-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/45">Client portal</p>
            <h1 className="mt-2 text-[28px] font-extrabold tracking-[-.03em]">Welcome back, {account?.firstName || account?.name || "trader"}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] ${kycStatus === "verified" ? "bg-[#0f9d58]/20 text-[#5fd08c]" : kycStatus === "pending" ? "bg-[#f5c842]/20 text-[#f0cf6a]" : "bg-white/10 text-white/60"}`}>
                KYC {kycStatus.replace("_", " ")}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[.12em] ${executionEnabled ? "bg-[#0f9d58]/20 text-[#5fd08c]" : "bg-white/10 text-white/60"}`}>
                Execution {executionEnabled ? "enabled" : "not configured"}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/deposit/" className="rounded-[3px] bg-[#e4002e] px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026]">Add funds</Link>
            <Link href="/dashboard/security/" className="rounded-[3px] border border-white/25 px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white hover:border-white/60">Security</Link>
            <Link href="/trading/" className="rounded-[3px] border border-white/25 px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white hover:border-white/60">Trade</Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-4 py-7 sm:px-6 lg:px-8">
        {error && <div className="mb-5 rounded-[3px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[13px] text-[#9f1722]">{error}</div>}

        {kycStatus !== "verified" && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#f0dfb5] bg-[#fff9ed] px-4 py-3">
            <p className="text-[12px] font-semibold text-[#8a6d00]">
              {kycStatus === "pending" ? "Your identity documents are under review. Trading unlocks after approval." : "Verify your identity to unlock live trading and withdrawals."}
            </p>
            <Link href="/verify/" className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Go to verification</Link>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Balance", value: formatMoney(balance, currency), eye: true },
            { label: "Equity", value: formatMoney(equity, currency) },
            { label: "Free margin", value: formatMoney(freeMargin, currency) },
            { label: "Open P/L", value: formatMoney(floatPnl, currency), tone: floatPnl > 0 ? "up" : floatPnl < 0 ? "down" : "" },
          ].map((card) => (
            <div key={card.label} className="rounded-[3px] border border-[#e5e3df] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">{card.label}</span>
                {card.eye && (
                  <button type="button" onClick={() => setHideBalance((v) => !v)} className="text-[10px] font-bold uppercase text-[#8a8d8e] hover:text-[#e4002e]">
                    {hideBalance ? "Show" : "Hide"}
                  </button>
                )}
              </div>
              <p className={`mt-2.5 font-mono text-[22px] font-extrabold tabular-nums ${card.tone === "up" ? "text-[#0f9d58]" : card.tone === "down" ? "text-[#d31c2b]" : ""}`}>
                {card.eye && hideBalance ? "••••" : card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
          <section className="rounded-[3px] border border-[#e5e3df] bg-white">
            <div className="flex items-center justify-between border-b border-[#eeeae4] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-extrabold">Open positions</h2>
                <p className="mt-0.5 text-[11px] text-[#54585a]">Written only from broker-confirmed fills</p>
              </div>
              <Link href="/positions/" className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">All positions</Link>
            </div>
            {trades.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <Wallet className="mx-auto h-7 w-7 text-[#c3c5c5]" />
                <p className="mt-3 text-[13px] font-extrabold">No open positions</p>
                <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-5 text-[#54585a]">
                  {executionEnabled ? "Positions appear here after a broker-confirmed execution." : "Execution is not configured in this deployment, so orders cannot open positions yet."}
                </p>
                <Link href="/markets/" className="mt-5 inline-flex rounded-[3px] bg-[#17191a] px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white">Explore markets</Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-[#faf9f7] text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54585a]">
                      <th className="px-5 py-3">Instrument</th><th className="px-5 py-3">Side</th><th className="px-5 py-3 text-right">Size</th>
                      <th className="px-5 py-3 text-right">Open</th><th className="px-5 py-3 text-right">P/L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trades.map((trade) => (
                      <tr key={trade.id} className="border-t border-[#eeeae4]">
                        <td className="px-5 py-3.5 text-[12px] font-extrabold">{trade.symbol}</td>
                        <td className="px-5 py-3.5 text-[12px] font-semibold uppercase text-[#54585a]">{trade.type}</td>
                        <td className="px-5 py-3.5 text-right font-mono text-[12px] tabular-nums">{trade.volume}</td>
                        <td className="px-5 py-3.5 text-right font-mono text-[12px] tabular-nums">{trade.openPrice}</td>
                        <td className={`px-5 py-3.5 text-right font-mono text-[12px] font-bold tabular-nums ${Number(trade.profit) >= 0 ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>{formatMoney(Number(trade.profit || 0), currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-[3px] border border-[#e5e3df] bg-white">
            <div className="flex items-center justify-between border-b border-[#eeeae4] px-5 py-4">
              <div>
                <h2 className="text-[15px] font-extrabold">Watchlist</h2>
                <p className="mt-0.5 text-[11px] text-[#54585a]">Live provider prices</p>
              </div>
              <Link href="/markets/" className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">All</Link>
            </div>
            {featured.length === 0 ? (
              <p className="px-5 py-8 text-[12px] text-[#54585a]">Live prices are unavailable right now.</p>
            ) : (
              <div className="divide-y divide-[#eeeae4]">
                {featured.slice(0, 7).map((quote) => (
                  <Link key={quote.symbol} href={`/trading/?symbol=${quote.symbol}`} className="flex items-center justify-between px-5 py-3 hover:bg-[#faf9f7]">
                    <span className="text-[12px] font-extrabold">{quote.symbol}</span>
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-[12px] tabular-nums text-[#26282a]">{quote.price.toFixed(quote.price < 10 ? 5 : 2)}</span>
                      <span className={`font-mono text-[11px] font-bold tabular-nums ${quote.changePercent >= 0 ? "text-[#0f9d58]" : "text-[#d31c2b]"}`}>
                        {quote.changePercent >= 0 ? "+" : ""}{quote.changePercent.toFixed(2)}%
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-5 rounded-[3px] border border-[#e5e3df] bg-white">
          <div className="flex items-center justify-between border-b border-[#eeeae4] px-5 py-4">
            <div>
              <h2 className="text-[15px] font-extrabold">Recent activity</h2>
              <p className="mt-0.5 text-[11px] text-[#54585a]">Funding requests and account transactions</p>
            </div>
            <Link href="/wallet/" className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Wallet</Link>
          </div>
          {transactions.length === 0 ? (
            <p className="px-5 py-8 text-[12px] text-[#54585a]">No account transactions yet.</p>
          ) : (
            <div className="divide-y divide-[#eeeae4]">
              {transactions.slice(0, 5).map((tx) => (
                <div key={String(tx.id)} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-[12px] font-extrabold capitalize">{String(tx.type)}</p>
                    <p className="text-[10px] text-[#8a8d8e]">{String(tx.method)} · {new Date(String(tx.createdAt)).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[12px] font-bold tabular-nums">{formatMoney(Number(tx.amount), String(tx.currency || currency))}</p>
                    <p className="text-[9px] font-extrabold uppercase tracking-[.1em] text-[#8a8d8e]">{String(tx.status)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-[3px] border border-[#e5e3df] bg-[#faf9f7] p-5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0f9d58]" />
            <div>
              <p className="text-[12px] font-extrabold">Server-side account controls</p>
              <p className="mt-1 text-[11px] leading-5 text-[#54585a]">Balances change only through reviewed, audited transactions. A suspended account loses access immediately.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-[3px] border border-[#e5e3df] bg-[#faf9f7] p-5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b97b12]" />
            <div>
              <p className="text-[12px] font-extrabold">Execution gate</p>
              <p className="mt-1 text-[11px] leading-5 text-[#54585a]">
                {executionEnabled ? "Orders route to the configured broker gateway; the app records a fill only when the broker confirms it." : "No broker gateway is configured, so trading stays disabled rather than showing simulated fills."}
              </p>
            </div>
          </div>
        </div>

        {kycStatus === "verified" && executionEnabled && (
          <p className="mt-4 flex items-center gap-2 text-[11px] text-[#0f7a44]"><Check className="h-3.5 w-3.5" /> Your account is verified and ready to trade.</p>
        )}
        <p className="mt-6 flex items-center gap-1.5 text-[10px] text-[#8a8d8e]">
          Trading leveraged products carries a high risk of loss. <Link href="/legal/#risk" className="underline">Risk disclosure</Link>
          <ArrowRight className="h-3 w-3" />
        </p>
      </div>
    </AxiAppShell>
  );
}
