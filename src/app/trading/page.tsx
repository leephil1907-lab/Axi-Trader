"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, BarChart3, Clock3, Gauge, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { apiFetch } from "@/lib/client-auth";
import { AxiAppShell } from "@/components/AxiAppShell";
import { TradingViewChart } from "@/components/TradingViewChart";

type Quote = { symbol: string; bid?: number; ask?: number; price?: number; change?: number; changePercent?: number; timestamp?: string };
type RawRecord = Record<string, unknown>;

function normalizeQuotes(value: unknown): Quote[] {
  const records: RawRecord[] = Array.isArray(value)
    ? value.filter((item) => item && typeof item === "object") as RawRecord[]
    : value && typeof value === "object"
      ? Object.entries(value as RawRecord).filter(([, item]) => item && typeof item === "object").map(([symbol, item]) => ({ symbol, ...(item as RawRecord) }))
      : [];
  return records.map((record) => {
    const symbol = String(record.symbol ?? record.ticker ?? record.instrument ?? record.name ?? "").trim();
    const number = (keys: string[]) => { for (const key of keys) { const value = Number(record[key]); if (Number.isFinite(value)) return value; } return undefined; };
    return { symbol, bid: number(["bid", "bidPrice"]), ask: number(["ask", "askPrice"]), price: number(["price", "last", "close", "value"]), change: number(["change", "changeValue"]), changePercent: number(["changePercent", "change_pct", "percentChange"]) };
  }).filter((quote) => quote.symbol);
}

function TradingInner() {
  const [symbol, setSymbol] = useState("");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [volume, setVolume] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [live, setLive] = useState(false);
  const [preview, setPreview] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [filled, setFilled] = useState("");
  const [executionEnabled, setExecutionEnabled] = useState<boolean | null>(null);
  const [kycStatus, setKycStatus] = useState<string>("");
  const [marketStatus, setMarketStatus] = useState<Record<string, { open: boolean; reason: string; opensAt: string | null; label: string }>>({});

  const [pendingSymbol, setPendingSymbol] = useState<string | null>(null);
  // "Try the demo" from the onboarding success screen lands here. Demo mode is a
  // read-only tour of live prices and charts — it never pretends to execute.
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("symbol");
    if (requested) setPendingSymbol(requested.toUpperCase());
    if (params.get("demo") === "1") setDemo(true);
  }, []);

  useEffect(() => {
    // Read the real execution/KYC state so the ticket can explain why it is disabled.
    apiFetch("/api/trades/")
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        setExecutionEnabled(Boolean(data.executionEnabled));
        setKycStatus(String(data.kycStatus || ""));
        setMarketStatus((data.marketStatus as typeof marketStatus) || {});
      })
      .catch(() => setExecutionEnabled(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadQuotes() {
      try {
        const response = await apiFetch("/api/markets/", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok || (payload.live !== true && payload.preview !== true)) throw new Error();
        const nextQuotes = normalizeQuotes(payload.data);
        if (!cancelled) {
          setQuotes(nextQuotes);
          setLive(payload.live === true);
          setPreview(payload.preview === true);
          setUpdatedAt(new Date().toISOString());
        }
      } catch {
        if (!cancelled) { setLive(false); setPreview(false); setQuotes([]); }
      }
    }
    void loadQuotes();
    const timer = window.setInterval(() => void loadQuotes(), 5000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  // Default the terminal to the first priced instrument, or to the instrument
  // requested in the URL (?symbol=), so the chart and ticket are never blank.
  useEffect(() => {
    if (quotes.length === 0) return;
    const hasPrice = (code: string) => quotes.some((q) => q.symbol.toUpperCase() === code);
    if (symbol && hasPrice(symbol)) return;
    if (pendingSymbol && hasPrice(pendingSymbol)) { setSymbol(pendingSymbol); return; }
    setSymbol(quotes[0].symbol);
  }, [quotes, symbol, pendingSymbol]);

  const selected = useMemo(() => quotes.find((item) => item.symbol.toUpperCase() === symbol.trim().toUpperCase()), [quotes, symbol]);
  const displayPrice = selected?.ask ?? selected?.bid ?? selected?.price;
  // This feed publishes a single mid price and NO bid/ask. We therefore show the
  // side fields only when the provider actually sent them. Presenting one mid as
  // both bid and ask would be a substituted price, not a feed — so when the
  // provider is silent the field says so and the mid stands on its own, named.
  const hasTwoSided = selected?.bid != null && selected?.ask != null;
  const midPrice = selected?.price ?? displayPrice;
  const missingSide = "Not provided by feed";

  /**
   * Why the ticket cannot send an order, in the order the server enforces it.
   * Each entry names the gate and what would clear it — no generic "unavailable".
   */
  const blockers: Array<{ code: string; text: string }> = [];
  if (demo) blockers.push({ code: "DEMO_TOUR", text: "This is the demo tour: prices are live but nothing is sent to a broker. Leave the demo to trade on your account." });
  if (kycStatus && kycStatus !== "verified") blockers.push({ code: "KYC_REQUIRED", text: "Identity verification must be approved before live trading. Submit documents under Verify identity." });
  const currentMarket = symbol ? marketStatus[symbol.toUpperCase()] : undefined;
  if (currentMarket && !currentMarket.open) {
    const reopening = currentMarket.opensAt ? ` Reopens ${new Date(currentMarket.opensAt).toUTCString()}.` : "";
    blockers.push({ code: "MARKET_CLOSED", text: `${symbol.toUpperCase()} market is closed. ${currentMarket.reason}${reopening}` });
  }
  if (executionEnabled === false) blockers.push({ code: "EXECUTION_GATEWAY_NOT_CONFIGURED", text: "No broker execution gateway is configured for this deployment, so no order can be placed. This is not a simulation — execution stays unavailable until BROKER_EXECUTION_URL, BROKER_API_KEY and BROKER_API_SECRET are set." });
  if (!hasTwoSided && currentMarket?.open) blockers.push({ code: "NO_BID_ASK", text: "This feed publishes a single mid price and no bid/ask. The broker gateway must supply the executable quote before an order is sent." });

  async function submit() {
    setMessage("");
    setFilled("");
    if (!symbol.trim() || !volume || Number(volume) <= 0) { setMessage("Select an instrument and enter a valid trade size."); return; }
    if ((!live && !preview) || !selected) { setMessage("Market data is unavailable for this instrument. No order was sent."); return; }
    setBusy(true);
    try {
      const response = await apiFetch("/api/trades/", {
        method: "POST",
        body: JSON.stringify({
          symbol: symbol.trim().toUpperCase(),
          side,
          volume: Number(volume),
          stopLoss: stopLoss === "" ? null : Number(stopLoss),
          takeProfit: takeProfit === "" ? null : Number(takeProfit),
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setFilled(`Order filled by the broker at ${data.trade.openPrice} for ${data.trade.volume} ${data.trade.symbol}. The position now appears in Positions.`);
        setVolume("");
      } else if (data.code === "KYC_REQUIRED") {
        setMessage("Identity verification is required before live trading. Complete verification, then try again.");
      } else {
        setMessage(data.error || "The order service did not return an execution confirmation.");
      }
    } catch { setMessage("The trading service could not be reached."); }
    finally { setBusy(false); }
  }

  return <AxiAppShell active="Trade">
    {demo && (
      <div className="border-b border-[#f3dc9a] bg-[#fdf6e3]">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[12px] text-[#7a5a00] sm:px-6 lg:px-8">
          <p><strong className="font-bold">Demo tour.</strong> Live prices and charts, no orders placed and no funds at risk.</p>
          <Link href="/dashboard/" className="font-bold underline">Leave demo</Link>
        </div>
      </div>
    )}
    <section className="bg-[#e4002e] text-white"><div className="mx-auto max-w-[1500px] px-4 py-7 sm:px-6 lg:px-8"><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-white/65">Axi Trading Platform</p><h1 className="mt-2 text-3xl font-black tracking-[-.045em] sm:text-4xl">Trade</h1><p className="mt-2 text-sm text-white/70">Analyse live markets, manage risk and send orders through the connected execution service.</p></div><div className="flex items-center gap-2 rounded-full bg-black/15 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider"><span className={`h-2 w-2 rounded-full ${live ? "bg-[#f5c842]" : preview ? "bg-[#f5c842]" : "bg-white/45"}`} />{live ? "Price feed connected" : preview ? "Preview sample feed" : "Price feed unavailable"}</div></div></div></section>
    <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8"><div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)_360px]">
      <aside className="order-2 rounded-md border border-[#e5e9ec] bg-white xl:order-1"><div className="border-b border-[#eef0f1] p-4"><div className="flex items-center justify-between"><h2 className="text-xs font-black uppercase tracking-wider">Watchlist</h2><SlidersHorizontal className="h-4 w-4 text-[#54595e]" /></div><p className="mt-1 text-[10px] text-[#939699]">Provider-backed prices only</p></div><div className="max-h-[520px] overflow-auto p-2">{quotes.length ? quotes.map((item) => { const price = item.ask ?? item.bid ?? item.price; const active = item.symbol.toUpperCase() === symbol.toUpperCase(); return <button key={item.symbol} type="button" onClick={() => setSymbol(item.symbol)} className={`w-full rounded-md p-3 text-left ${active ? "bg-[#f9f9f9]" : "hover:bg-[#f9f9f9]"}`}><div className="flex items-center justify-between gap-2"><span className="text-xs font-extrabold">{item.symbol}</span><span className="text-[10px] font-bold text-[#54595e]">{item.changePercent == null ? "—" : `${item.changePercent > 0 ? "+" : ""}${item.changePercent.toFixed(2)}%`}</span></div><div className="mt-1 text-sm font-black tabular-nums">{price == null ? "—" : price}</div></button>; }) : <div className="p-5 text-xs leading-5 text-[#54595e]">No live instruments are currently available from the configured market-data provider.</div>}</div></aside>
      <section className="order-1 min-w-0 rounded-md border border-[#e5e9ec] bg-white xl:order-2"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eef0f1] p-4"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#54595e]">Market</p><div className="mt-1 flex items-center gap-3"><h2 className="text-xl font-black">{symbol || "Select an instrument"}</h2>{displayPrice != null && <span className="text-sm font-black tabular-nums">{displayPrice}</span>}</div></div><div className="text-right text-[10px] text-[#939699]"><div className="flex items-center justify-end gap-1"><Clock3 className="h-3.5 w-3.5" />5s market refresh</div><div className="mt-1">{updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString()}` : "Waiting for provider"}</div></div></div><div className="p-2"><TradingViewChart symbol={symbol} /></div><div className="grid grid-cols-2 border-t border-[#eef0f1] sm:grid-cols-4"><div className="p-4"><span className="text-[9px] font-extrabold uppercase text-[#939699]">{hasTwoSided ? "Bid" : "Bid"}</span><strong className={`mt-1 block text-sm tabular-nums ${hasTwoSided ? "" : "text-[#939699]"}`}>{hasTwoSided ? selected!.bid : missingSide}</strong></div><div className="border-l border-[#eef0f1] p-4"><span className="text-[9px] font-extrabold uppercase text-[#939699]">{hasTwoSided ? "Ask" : "Ask"}</span><strong className={`mt-1 block text-sm tabular-nums ${hasTwoSided ? "" : "text-[#939699]"}`}>{hasTwoSided ? selected!.ask : missingSide}</strong></div><div className="border-t border-[#eef0f1] p-4 sm:border-l sm:border-t-0"><span className="text-[9px] font-extrabold uppercase text-[#939699]">Change</span><strong className="mt-1 block text-sm">{selected?.changePercent == null ? "—" : `${selected.changePercent.toFixed(2)}%`}</strong></div><div className="border-l border-t border-[#eef0f1] p-4 sm:border-t-0"><span className="text-[9px] font-extrabold uppercase text-[#939699]">Source</span><strong className="mt-1 block text-sm">{live ? "Live provider" : preview ? "Preview sample" : "Unavailable"}</strong></div></div></section>
      <aside className="order-3 space-y-4"><section className="rounded-md border border-[#e5e9ec] bg-white p-5"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-md bg-[#131315] text-white"><BarChart3 className="h-4 w-4" /></div><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#54595e]">Order ticket</p><h2 className="text-lg font-black">{symbol || "Select market"}</h2></div></div><div className="mt-5 grid grid-cols-2 gap-1 rounded-md bg-[#eef0f1] p-1"><button type="button" onClick={() => setSide("buy")} className={`rounded py-3 text-xs font-extrabold uppercase tracking-wider ${side === "buy" ? "bg-white text-[#e4002e] shadow-sm" : "text-[#54595e]"}`}>Buy</button><button type="button" onClick={() => setSide("sell")} className={`rounded py-3 text-xs font-extrabold uppercase tracking-wider ${side === "sell" ? "bg-white text-[#e4002e] shadow-sm" : "text-[#54595e]"}`}>Sell</button></div><label className="mt-5 block text-[10px] font-extrabold uppercase tracking-wider text-[#54595e]">Trade size<input value={volume} onChange={(e) => setVolume(e.target.value)} type="number" min="0" step="any" placeholder="Enter size" className="mt-2 h-11 w-full rounded-md border border-[#c4c8cc] px-3 text-sm outline-none focus:border-[#e4002e]" /></label><div className="mt-4 grid grid-cols-2 gap-3"><label className="text-[10px] font-extrabold uppercase tracking-wider text-[#54595e]">Stop loss<input value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} type="number" step="any" placeholder="Optional" className="mt-2 h-10 w-full rounded-md border border-[#c4c8cc] px-3 text-sm outline-none focus:border-[#e4002e]" /></label><label className="text-[10px] font-extrabold uppercase tracking-wider text-[#54595e]">Take profit<input value={takeProfit} onChange={(e) => setTakeProfit(e.target.value)} type="number" step="any" placeholder="Optional" className="mt-2 h-10 w-full rounded-md border border-[#c4c8cc] px-3 text-sm outline-none focus:border-[#e4002e]" /></label></div><div className="mt-5 grid grid-cols-2 gap-3 rounded-md bg-[#f9f9f9] p-3 text-xs"><div><span className="text-[9px] font-bold uppercase text-[#939699]">Side</span><strong className="mt-1 block uppercase">{side}</strong></div><div><span className="text-[9px] font-bold uppercase text-[#939699]">Size</span><strong className="mt-1 block">{volume || "—"}</strong></div></div>{blockers.length > 0 && <div className="mt-4 space-y-2">{blockers.map((b) => <div key={b.code} role="status" className="rounded-md border border-[#f0dfb5] bg-[#fff9ed] p-3 text-[11px] leading-5 text-[#8a5b10]"><strong className="block text-[10px] font-extrabold uppercase tracking-wider">{b.code.replaceAll("_", " ")}</strong>{b.text}</div>)}</div>}
              {message && <div role="alert" className="mt-4 rounded-md border border-[#efc5c8] bg-[#fff5f5] p-3 text-xs leading-5 text-[#9f1722]">{message}</div>}<button type="button" disabled={busy || !symbol || !live || blockers.length > 0} onClick={submit} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#131315] text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#2a2c2d] disabled:cursor-not-allowed disabled:opacity-45">{busy ? "Sending order…" : `Place ${side === "buy" ? "Buy" : "Sell"} order`}<ArrowRight className="h-4 w-4" /></button></section><section className="rounded-md bg-[#131315] p-5 text-white"><div className="flex items-center gap-3"><Gauge className="text-[#f5c842]" /><h2 className="font-black">Risk & execution</h2></div><p className="mt-3 text-xs leading-5 text-white/55">Market orders are submitted only when a live provider quote is available. Execution is confirmed only by the connected broker gateway.</p></section><section className="rounded-md border border-[#e5e9ec] bg-white p-5"><div className="flex items-center gap-3"><ShieldCheck className="text-[#e4002e]" /><h2 className="font-black">TradingView analysis</h2></div><p className="mt-3 text-xs leading-5 text-[#54595e]">TradingView Advanced Charts are integrated into the current Axi Trading Platform experience. Broker execution and account pricing remain separate services.</p><div className="mt-3 flex items-start gap-2 text-[10px] leading-4 text-[#939699]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />Charts are for analysis; always verify the executable quote shown by the connected broker.</div></section></aside>
    </div></div>
  </AxiAppShell>;
}

export default function TradingPage() {
  return <TradingInner />;
}
