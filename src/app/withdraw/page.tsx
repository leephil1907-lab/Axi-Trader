"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Banknote, Check, ChevronLeft, Clock3,
  Loader2, ShieldCheck, Wallet,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { apiFetch } from "@/lib/client-auth";

/**
 * Withdrawal request — the mirror of the deposit flow.
 *
 * The client cannot move money here. It records an intent, the server holds it
 * as pending, and an operator completes it. Every gate is visible before the
 * reader commits: unverified identity, no available balance, no enabled method,
 * amount below the method minimum or above the balance. The balance shown is
 * the server's, read fresh on load and re-read after submission.
 */

type FundingMethod = {
  id: string;
  key: string;
  name: string;
  type: string;
  asset?: string | null;
  network?: string | null;
  logoUrl?: string | null;
  minAmount?: number | null;
  maxAmount?: number | null;
};

type Tx = {
  id: string;
  type: string;
  amount: number | string;
  currency: string;
  method: string;
  status: string;
  createdAt: string;
  declineReason?: string | null;
};

const STEPS = ["Method", "Amount", "Confirm"] as const;

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default function WithdrawPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [kycStatus, setKycStatus] = useState<string>("unverified");
  const [currency, setCurrency] = useState("USD");
  const [methods, setMethods] = useState<FundingMethod[]>([]);
  const [methodKey, setMethodKey] = useState("");
  const [amount, setAmount] = useState("");
  const [details, setDetails] = useState("");
  const [history, setHistory] = useState<Tx[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<Tx | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [portfolioRes, methodsRes, txRes] = await Promise.all([
        apiFetch("/api/user/portfolio/", { cache: "no-store" }),
        apiFetch("/api/funding/methods/", { cache: "no-store" }),
        apiFetch("/api/user/transactions/", { cache: "no-store" }),
      ]);
      const portfolio = await portfolioRes.json().catch(() => ({}));
      const methodData = await methodsRes.json().catch(() => ({}));
      const txData = await txRes.json().catch(() => ({}));

      if (portfolio.user) {
        setBalance(Number(portfolio.user.balance || 0));
        setCurrency(portfolio.user.currency || "USD");
        setKycStatus(String(portfolio.user.kycStatus || "unverified"));
      }
      const list: FundingMethod[] = Array.isArray(methodData.methods) ? methodData.methods : [];
      setMethods(list);
      if (list.length && !list.some((entry) => entry.key === methodKey)) setMethodKey(list[0].key);
      const rows: Tx[] = Array.isArray(txData.transactions) ? txData.transactions : [];
      setHistory(rows.filter((row) => row.type === "withdrawal").slice(0, 5));
    } catch {
      setError("Could not load your account. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, [methodKey]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const method = useMemo(() => methods.find((entry) => entry.key === methodKey) ?? null, [methods, methodKey]);
  const value = Number(amount);
  const validAmount = Number.isFinite(value) && value > 0;

  const block = useMemo(() => {
    if (kycStatus !== "verified") return { code: "KYC", text: "Identity verification must be approved before a withdrawal can be requested." };
    if (!methods.length) return { code: "METHODS", text: "No withdrawal method is enabled for your region and currency yet." };
    if (balance <= 0) return { code: "BALANCE", text: "Your available balance is zero, so there is nothing to withdraw." };
    return null;
  }, [kycStatus, methods.length, balance]);

  const amountProblem = useMemo(() => {
    if (!validAmount) return "Enter an amount greater than zero.";
    if (value > balance) return `The maximum you can request is ${money(balance, currency)}.`;
    if (method?.minAmount != null && value < method.minAmount) return `The minimum for ${method.name} is ${money(method.minAmount, currency)}.`;
    if (method?.maxAmount != null && value > method.maxAmount) return `The maximum for ${method.name} is ${money(method.maxAmount, currency)}.`;
    return "";
  }, [validAmount, value, balance, method, currency]);

  const submit = async () => {
    if (!method || amountProblem || !details.trim()) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await apiFetch("/api/user/transactions/", {
        method: "POST",
        body: JSON.stringify({ type: "withdrawal", amount: value, currency, method: method.key, details: details.trim().slice(0, 500) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The withdrawal request was not accepted.");
      setReceipt(data.transaction ?? { id: "", type: "withdrawal", amount: value, currency, method: method.key, status: "pending", createdAt: new Date().toISOString() });
      // Re-read the server's balance rather than guessing what it should be.
      const portfolioRes = await apiFetch("/api/user/portfolio/", { cache: "no-store" });
      const portfolio = await portfolioRes.json().catch(() => ({}));
      if (portfolio.user) setBalance(Number(portfolio.user.balance || 0));
      setStep(1);
      setAmount("");
      setDetails("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The withdrawal request failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <Shell>
        <div className="mx-auto max-w-[560px] px-4 py-12">
          <div className="rounded-[6px] border border-[#eef0f1] bg-white p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#eef0f1]">
              <Clock3 className="h-7 w-7 text-[#54595e]" />
            </span>
            <h1 className="mt-5 text-[24px] font-extrabold tracking-[-.02em]">Request received</h1>
            <p className="mt-2 text-[13.5px] leading-6 text-[#54595e]">
              Your withdrawal is queued for review. Nothing has left your account yet — an operator checks the
              destination before the balance moves, and you will see the status change in your history.
            </p>
            <dl className="mt-6 divide-y divide-[#eef0f1] rounded-[5px] border border-[#eef0f1] text-left text-[12.5px]">
              {[
                ["Amount", `${money(Number(receipt.amount), receipt.currency)} ${receipt.currency}`],
                ["Method", method?.name ?? receipt.method],
                ["Status", "Pending review"],
                ["Reference", receipt.id ? receipt.id.slice(0, 8).toUpperCase() : "—"],
              ].map(([label, shown]) => (
                <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-[#939699]">{label}</dt>
                  <dd className="font-semibold text-[#131315]">{shown}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Link href="/dashboard/" className="flex-1 rounded-[6px] bg-[#131315] py-3 text-center text-[13.5px] font-medium text-white hover:bg-black">
                Back to dashboard
              </Link>
              <button type="button" onClick={() => setReceipt(null)} className="flex-1 rounded-[3px] border border-[#c4c8cc] py-3 text-[13.5px] font-medium hover:border-[#131315]">
                Request another
              </button>
            </div>
          </div>
          <WithdrawalHistory rows={history} currency={currency} />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mx-auto grid max-w-[1080px] gap-6 px-4 py-8 lg:grid-cols-[1fr_320px] lg:px-8">
        <section className="overflow-hidden rounded-[6px] border border-[#eef0f1] bg-white">
          <div className="border-b border-[#eef0f1] px-6 py-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#939699]">
                  Step {step} of {STEPS.length} · {STEPS[step - 1]}
                </p>
                <h1 className="mt-1.5 text-[22px] font-extrabold tracking-[-.02em]">Withdraw funds</h1>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-[#939699]">Available</p>
                <p className="text-[16px] font-extrabold tabular-nums">{loading ? "—" : money(balance, currency)}</p>
              </div>
            </div>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-[#eef0f1]">
              <div className="h-full rounded-full bg-[#e4002e] transition-all duration-300" style={{ width: `${(step / STEPS.length) * 100}%` }} />
            </div>
          </div>

          <div className="p-6">
            {loading ? (
              <p className="flex items-center gap-2 py-10 text-[13px] text-[#54595e]">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading your account…
              </p>
            ) : block ? (
              <div className="rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-5">
                <p className="flex items-center gap-2 text-[14px] font-bold text-[#8a6d00]">
                  <AlertTriangle className="h-4 w-4" /> Withdrawals are blocked
                </p>
                <p className="mt-2 text-[12.5px] leading-6 text-[#6b6236]">{block.text}</p>
                <Link
                  href={block.code === "KYC" ? "/verify/" : block.code === "BALANCE" ? "/deposit/" : "/helpcenter/"}
                  className="mt-4 inline-flex items-center gap-2 rounded-[6px] bg-[#131315] px-5 py-2.5 text-[13px] font-medium text-white"
                >
                  {block.code === "KYC" ? "Verify your identity" : block.code === "BALANCE" ? "Add funds" : "See funding methods"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <>
                {error && (
                  <p className="mb-4 rounded-[3px] border border-[#e4002e]/30 bg-[#fff4f5] px-4 py-3 text-[12.5px] font-semibold text-[#b20024]">{error}</p>
                )}

                {step === 1 && (
                  <div>
                    <p className="text-[12.5px] text-[#54595e]">Choose where the money should go. Only methods enabled for your region appear here.</p>
                    <div className="mt-4 space-y-2">
                      {methods.map((entry) => {
                        const selected = entry.key === methodKey;
                        return (
                          <button
                            type="button"
                            key={entry.id}
                            onClick={() => setMethodKey(entry.key)}
                            aria-pressed={selected}
                            className={`flex w-full items-center gap-3 rounded-[5px] border p-3.5 text-left transition ${
                              selected ? "border-[#e4002e] bg-[#fff4f5]" : "border-[#eef0f1] hover:border-[#c4c8cc]"
                            }`}
                          >
                            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[3px] bg-[#f4f5f6]">
                              <BrandMark method={entry} size={26} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13.5px] font-bold text-[#131315]">{entry.name}</span>
                              <span className="block text-[11px] capitalize text-[#939699]">
                                {entry.type}
                                {entry.minAmount != null && ` · min ${money(entry.minAmount, currency)}`}
                              </span>
                            </span>
                            <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-[#e4002e] bg-[#e4002e]" : "border-[#c4c8cc]"}`}>
                              {selected && <Check className="h-2.5 w-2.5 text-white" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-6 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3 text-[13.5px] font-medium text-white hover:bg-[#b20024]"
                      >
                        Continue <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <label htmlFor="withdraw-amount" className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">
                      Amount ({currency})
                    </label>
                    <div className="mt-2 flex items-stretch gap-2">
                      <input
                        id="withdraw-amount"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.01"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        placeholder="0.00"
                        className="h-12 flex-1 rounded-[3px] border border-[#c4c8cc] px-4 text-[15px] tabular-nums outline-none focus:border-[#e4002e]"
                      />
                      <button
                        type="button"
                        onClick={() => setAmount(String(balance))}
                        className="rounded-[3px] border border-[#c4c8cc] px-4 text-[12px] font-bold uppercase tracking-wide hover:border-[#131315]"
                      >
                        Max
                      </button>
                    </div>
                    {amount && amountProblem && <p className="mt-2 text-[12px] font-semibold text-[#b20024]">{amountProblem}</p>}
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      {[0.25, 0.5, 1].map((fraction) => (
                        <button
                          key={fraction}
                          type="button"
                          onClick={() => setAmount((balance * fraction).toFixed(2))}
                          className="rounded-[3px] border border-[#eef0f1] py-2.5 text-[12px] font-semibold text-[#54595e] hover:border-[#c4c8cc]"
                        >
                          {fraction === 1 ? "All" : `${fraction * 100}%`} · {money(balance * fraction, currency)}
                        </button>
                      ))}
                    </div>
                    <div className="mt-6 flex justify-between">
                      <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#54595e] hover:text-[#131315]">
                        <ChevronLeft className="h-4 w-4" /> Back
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        disabled={Boolean(amountProblem)}
                        className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3 text-[13.5px] font-medium text-white hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Continue <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <dl className="divide-y divide-[#eef0f1] rounded-[5px] border border-[#eef0f1] text-[12.5px]">
                      {[
                        ["Amount", money(value, currency)],
                        ["Method", method?.name ?? "—"],
                        ["Remaining after approval", money(Math.max(0, balance - value), currency)],
                      ].map(([label, shown]) => (
                        <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
                          <dt className="text-[#939699]">{label}</dt>
                          <dd className="font-bold tabular-nums text-[#131315]">{shown}</dd>
                        </div>
                      ))}
                    </dl>
                    <label htmlFor="withdraw-details" className="mt-5 block text-[10px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">
                      Destination details
                    </label>
                    <textarea
                      id="withdraw-details"
                      value={details}
                      onChange={(event) => setDetails(event.target.value)}
                      placeholder="Account number, wallet address or the payout details for your method"
                      className="mt-2 min-h-[104px] w-full rounded-[3px] border border-[#c4c8cc] px-4 py-3 text-[13px] outline-none focus:border-[#e4002e]"
                    />
                    <p className="mt-2 flex items-start gap-2 text-[11px] leading-5 text-[#939699]">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      An operator checks these details against your verified identity before the payout is released.
                      Nothing is debited until that review completes.
                    </p>
                    <div className="mt-6 flex justify-between">
                      <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#54595e] hover:text-[#131315]">
                        <ChevronLeft className="h-4 w-4" /> Back
                      </button>
                      <button
                        type="button"
                        onClick={() => void submit()}
                        disabled={submitting || Boolean(amountProblem) || !details.trim()}
                        className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3 text-[13.5px] font-medium text-white hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
                        Request withdrawal
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-[6px] border border-[#eef0f1] bg-[#f9f9f9] p-5">
            <p className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[.12em] text-[#54595e]">
              <Wallet className="h-4 w-4" /> Your account
            </p>
            <p className="mt-3 text-[26px] font-extrabold tabular-nums">{loading ? "—" : money(balance, currency)}</p>
            <p className="mt-1 text-[11px] text-[#939699]">Available to withdraw · {currency}</p>
            <p className="mt-4 flex items-center gap-2 text-[11.5px]">
              <ShieldCheck className={`h-3.5 w-3.5 ${kycStatus === "verified" ? "text-[#0f9d58]" : "text-[#b97b12]"}`} />
              Identity: <span className="font-semibold capitalize">{kycStatus.replace(/_/g, " ")}</span>
            </p>
          </div>
          <div className="rounded-[6px] border border-[#eef0f1] p-5">
            <p className="text-[12px] font-extrabold uppercase tracking-[.12em] text-[#54595e]">How payout works</p>
            <ol className="mt-3 space-y-2.5">
              {[
                "You submit the request and the destination.",
                "The amount is held, not removed, while an operator reviews.",
                "Approval debits the balance once and releases the payout.",
              ].map((line, index) => (
                <li key={line} className="flex gap-2.5 text-[11.5px] leading-5 text-[#54595e]">
                  <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#e4002e]/10 text-[9px] font-extrabold text-[#e4002e]">
                    {index + 1}
                  </span>
                  {line}
                </li>
              ))}
            </ol>
          </div>
          <WithdrawalHistory rows={history} currency={currency} />
        </aside>
      </div>
    </Shell>
  );
}

function WithdrawalHistory({ rows, currency }: { rows: Tx[]; currency: string }) {
  if (!rows.length) return null;
  return (
    <div className="rounded-[6px] border border-[#eef0f1] p-5">
      <p className="text-[12px] font-extrabold uppercase tracking-[.12em] text-[#54595e]">Recent withdrawals</p>
      <ul className="mt-3 divide-y divide-[#eef0f1]">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 py-2.5 text-[12px]">
            <span className="min-w-0">
              <span className="block font-semibold tabular-nums">{money(Number(row.amount), row.currency || currency)}</span>
              <span className="block text-[10.5px] text-[#939699]">{new Date(row.createdAt).toLocaleDateString()}</span>
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide ${
                row.status === "completed"
                  ? "bg-[#e8f6ee] text-[#0f7a44]"
                  : row.status === "rejected" || row.status === "declined"
                    ? "bg-[#fff4f5] text-[#b20024]"
                    : "bg-[#fff9ed] text-[#8a6d00]"
              }`}
            >
              {row.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f4f5f6]">
      <header className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto flex h-[60px] max-w-[1080px] items-center gap-3 px-4 lg:px-8">
          <Link href="/dashboard/" className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#54595e] hover:text-[#131315]">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0f9d58]">
            <ShieldCheck className="h-3.5 w-3.5" /> Reviewed payout
          </span>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
