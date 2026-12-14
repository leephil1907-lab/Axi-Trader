"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronDown, Clock3, Copy, Gift,
  Globe2, Loader2, ShieldCheck, Wallet,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { BrandMark } from "@/components/BrandMark";
import { apiFetch } from "@/lib/client-auth";

const countryCodes = `AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW`.split(" ");
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => regionNames.of(code) || code;

type Method = {
  id: string; key: string; name: string; type: string;
  minAmount: number | null; maxAmount: number | null;
  instructions: string | null; asset: string | null; network: string | null;
  walletAddress: string | null; bankName: string | null; bankAccountName: string | null;
  bankAccount: string | null; bankRouting: string | null; bankSwift: string | null;
  payeeName: string | null; payeeAccount: string | null;
  stripeEnabled: boolean; stripePublicKey: string | null; logoUrl: string | null;
  detailsOnRequest: boolean;
};

type IssuedDetails = {
  accountName?: string; accountOrHandle?: string; bankName?: string; reference?: string; note?: string;
};

type DetailRequest = {
  id: string; methodKey: string; status: string; details: string | null;
  expiresAt: string | null; issuedAt: string | null; declineReason: string | null;
};

const STEPS = ["Region", "Method", "Amount", "Pay"] as const;
const TYPE_HINT: Record<string, string> = {
  card: "Card payment — processed by the payment provider",
  crypto: "Crypto transfer — declare the transfer for review",
  bank: "Bank transfer — send to the account you are given",
  wallet: "Instant transfer — details issued on request",
  other: "Alternative method",
};

export default function DepositPage() {
  const [step, setStep] = useState(1);
  const [country, setCountry] = useState("US");
  const [currency, setCurrency] = useState("USD");
  const [methods, setMethods] = useState<Method[]>([]);
  const [method, setMethod] = useState<Method | null>(null);
  const [amount, setAmount] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promotions, setPromotions] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState("");
  const [kycBlocked, setKycBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [done, setDone] = useState(false);
  const [paying, setPaying] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  // Crypto declaration
  const [txHash, setTxHash] = useState("");
  const [senderAddress, setSenderAddress] = useState("");

  // Instant-transfer request flow
  const [detailRequest, setDetailRequest] = useState<DetailRequest | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [methodsRes, promosRes] = await Promise.all([
        apiFetch("/api/funding/methods/", {}),
        apiFetch("/api/user/promotions/", {}),
      ]);
      const methodsData = await methodsRes.json();
      const promosData = await promosRes.json();
      if (!methodsRes.ok) throw new Error(methodsData.error || "Funding methods unavailable");
      if (methodsData.country) setCountry(methodsData.country);
      if (methodsData.currency) setCurrency(methodsData.currency);
      setMethods(methodsData.methods || []);
      setPromotions(promosData.promotions || []);
      setMethod(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load funding options");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const chooseCountry = async (code: string) => {
    setCountry(code);
    setMethod(null);
    setStep(1);
    setCountryOpen(false);
    setCountrySearch("");
    setError("");
    try {
      const res = await apiFetch("/api/user/funding-profile/", { method: "PATCH", body: JSON.stringify({ country: code }) });
      if (!res.ok) throw new Error("Could not save your country");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your country");
    }
  };

  const countryList = useMemo(
    () => countryCodes.filter((code) => `${code} ${countryName(code)}`.toLowerCase().includes(countrySearch.toLowerCase())),
    [countrySearch],
  );

  const value = Number(amount);
  const promo = promotions.find((p) => String(p.currency || "").toUpperCase() === currency.toUpperCase()) as
    | { minDeposit?: number; bonusPercent?: number; maxBonus?: number; name?: string; code?: string }
    | undefined;
  const bonus =
    promo && Number.isFinite(value) && value >= Number(promo.minDeposit || 0)
      ? Math.min((value * Number(promo.bonusPercent || 0)) / 100, promo.maxBonus == null ? Infinity : Number(promo.maxBonus))
      : 0;

  const isCrypto = method?.type === "crypto";
  const isRequestBased = Boolean(method?.detailsOnRequest);
  const issued = useMemo<IssuedDetails | null>(() => {
    if (!detailRequest?.details) return null;
    try { return JSON.parse(detailRequest.details) as IssuedDetails; } catch { return null; }
  }, [detailRequest]);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard blocked; the value is still visible */ }
  };

  /** Ask the operator to issue receiving details for an instant-transfer method. */
  const requestDetails = async () => {
    if (!method) return;
    setRequesting(true);
    setRequestMessage("");
    setError("");
    try {
      const res = await apiFetch("/api/user/deposit-details/", {
        method: "POST",
        body: JSON.stringify({ method: method.key, amount: Number.isFinite(value) ? value : 0, currency }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not request deposit details");
      setDetailRequest(data.request as DetailRequest);
      setRequestMessage(
        data.reused
          ? "You already have valid details for this method."
          : "Request sent. Your details will appear here once an operator issues them.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request deposit details");
    } finally {
      setRequesting(false);
    }
  };

  // Poll for issued details while we are on the pay step and nothing is issued yet.
  useEffect(() => {
    if (!isRequestBased || !method || issued || step !== 4) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch(`/api/user/deposit-details/?method=${encodeURIComponent(method.key)}`, {});
        if (!res.ok) return;
        const data = await res.json();
        const live = (data.requests || []).find((r: DetailRequest) => r.status === "issued" && r.details);
        if (!cancelled && live) setDetailRequest(live);
      } catch { /* transient; the next tick retries */ }
    }, 15_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [isRequestBased, method, issued, step]);

  const verifyBanner = kycBlocked ? (
    <div role="alert" className="mb-5 rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] px-4 py-3.5 text-[13px] leading-6 text-[#8a5b10]">
      <p className="font-bold">Verify your identity to fund your account.</p>
      <p className="mt-1">Deposits and withdrawals are locked until your identity is approved. Electronic checks usually finish in minutes; manual review is targeted within 1–2 business days.</p>
      <Link href="/verify/" className="mt-2 inline-flex items-center gap-1.5 rounded-[3px] bg-[#131315] px-4 py-2 text-[11px] font-extrabold uppercase tracking-[.1em] text-white">Verify identity</Link>
    </div>
  ) : null;

  const submit = async () => {
    setError("");
    if (!method) return setError("Select a payment method.");
    if (!Number.isFinite(value) || value <= 0) return setError("Enter a valid amount.");
    if (method.minAmount !== null && value < method.minAmount) return setError(`Minimum funding amount is ${method.minAmount} ${currency}.`);
    if (method.maxAmount !== null && value > method.maxAmount) return setError(`Maximum funding amount is ${method.maxAmount} ${currency}.`);
    if (isRequestBased && !issued) return setError("Wait for your deposit details to be issued before submitting.");
    if (isCrypto && txHash && !/^(0x[0-9a-fA-F]{64}|[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{43,88})$/.test(txHash.trim())) {
      return setError("That transaction hash does not look valid for a supported network.");
    }

    setPaying(true);
    try {
      const res = await apiFetch("/api/user/transactions/", {
        method: "POST",
        body: JSON.stringify({
          type: "deposit",
          amount: value,
          currency,
          method: method.key,
          promoCode: promoCode.trim() || undefined,
          ...(isCrypto ? { txHash: txHash.trim() || undefined, senderAddress: senderAddress.trim() || undefined } : {}),
        }),
      });
      const data = await res.json();
      if (res.status === 403 && data.code === "KYC_REQUIRED") {
        // Surface the compliance gate as an action, not a generic failure.
        setKycBlocked(true);
        throw new Error(data.error || "Verify your identity before funding your account.");
      }
      if (!res.ok) throw new Error(data.error || "Deposit request failed");
      if (data.url) { window.location.assign(data.url); return; }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deposit request failed");
    } finally {
      setPaying(false);
    }
  };

  // ---------------------------------------------------------------- done view
  if (done) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f4f5f6] p-5">
        <div className="w-full max-w-md rounded-[6px] border border-[#eef0f1] bg-white p-8 text-center shadow-sm">
          <Check className="mx-auto h-16 w-16 text-[#16884a]" />
          <h1 className="mt-4 text-2xl font-black">Funding request recorded</h1>
          <p className="mt-2 text-sm text-[#6d6963]">
            It is <strong>pending</strong>. Your balance has not changed and will not change until the payment is
            verified and reviewed.
          </p>
          <Link href="/dashboard/" className="mt-6 inline-flex rounded-[3px] bg-[#131315] px-5 py-3 font-bold text-white">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f6] text-[#131315]">
      <header className="sticky top-0 z-50 border-b border-[#eef0f1] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
          <Link href="/dashboard/" className="rounded-lg p-2 hover:bg-[#f3f0eb]" aria-label="Back to dashboard"><ArrowLeft size={19} /></Link>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#817b74]">Funds</p>
            <h1 className="font-black">Add funds</h1>
          </div>
          <div className="ml-auto flex items-center gap-2 text-xs font-bold text-[#16884a]"><ShieldCheck size={17} /> Secure funding</div>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-7 lg:grid-cols-[1fr_340px]">
        <section className="overflow-hidden rounded-[6px] border border-[#eef0f1] bg-white shadow-sm">
          <div className="px-6 pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[#817b74]">STEP {step} OF 4 · {STEPS[step - 1].toUpperCase()}</p>
                <h2 className="mt-1 text-2xl font-black">Fund your trading account</h2>
              </div>
              <span className="text-xs font-bold text-[#817b74]">{countryName(country)}</span>
            </div>
            <div className="mt-5 h-1.5 rounded-full bg-[#eef0f1]">
              <div className="h-full rounded-full bg-[#e4002e] transition-all" style={{ width: `${step * 25}%` }} />
            </div>
          </div>

          <div className="p-6">
            {/* ------------------------------------------------ 1. region */}
            {step === 1 && (
              <div>
                <label className="text-xs font-bold uppercase text-[#817b74]">Country / Region</label>
                <div className="relative mt-2">
                  <button type="button" onClick={() => setCountryOpen(!countryOpen)} className="flex w-full items-center gap-3 rounded-[3px] border border-[#dcd7d0] bg-white px-4 py-3.5 text-left">
                    <Globe2 size={18} className="text-[#817b74]" />
                    <span className="flex-1 font-semibold">{countryName(country)} <span className="text-xs text-[#817b74]">({country})</span></span>
                    <ChevronDown size={18} className={`transition ${countryOpen ? "rotate-180" : ""}`} />
                  </button>
                  {countryOpen && (
                    <div className="absolute z-40 mt-2 w-full overflow-hidden rounded-[5px] border border-[#eef0f1] bg-white shadow-xl">
                      <div className="border-b border-[#eef0f1] p-3">
                        <input autoFocus value={countrySearch} onChange={(e) => setCountrySearch(e.target.value)} placeholder="Search country or region" className="w-full rounded-lg border border-[#dcd7d0] px-3 py-2.5 outline-none focus:border-[#e4002e]" />
                      </div>
                      <div className="max-h-80 overflow-y-auto p-2">
                        {countryList.map((code) => (
                          <button type="button" key={code} onClick={() => void chooseCountry(code)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left hover:bg-[#faf8f5] ${country === code ? "bg-[#fff4f5] text-[#e4002e]" : ""}`}>
                            <span className="text-sm font-semibold">{countryName(code)}</span>
                            <span className="text-[10px] text-[#817b74]">{code}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#817b74]">Methods are filtered by your region and the payment configuration enabled for it.</p>
                <button disabled={loading} onClick={() => setStep(2)} className="mt-5 w-full rounded-[3px] bg-[#131315] py-3.5 font-bold text-white disabled:opacity-50">
                  Continue <ArrowRight size={16} className="inline" />
                </button>
              </div>
            )}

            {/* ------------------------------------------------ 2. method */}
            {step === 2 && (
              <div>
                <label className="text-xs font-bold uppercase text-[#817b74]">Payment method</label>
                {loading ? (
                  <p className="py-8 text-sm text-[#817b74]"><Loader2 className="inline animate-spin" size={16} /> Loading available methods…</p>
                ) : methods.length === 0 ? (
                  <div className="mt-3 rounded-[5px] border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                    <AlertTriangle className="mr-2 inline" size={17} />
                    No funding method is enabled for {countryName(country)}/{currency}. An operator configures these in Admin → Funding methods.
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {methods.map((candidate) => (
                      <button type="button" key={candidate.id} onClick={() => { setMethod(candidate); setDetailRequest(null); setRequestMessage(""); }} className={`w-full rounded-[5px] border p-4 text-left transition ${method?.id === candidate.id ? "border-[#e4002e] bg-[#fff4f5] ring-1 ring-[#e4002e]" : "border-[#eef0f1] hover:border-[#c4c8cc]"}`}>
                        <div className="flex items-center gap-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[3px] bg-[#f4f5f6]"><BrandMark method={candidate} size={34} /></div>
                          <div className="flex-1">
                            <b>{candidate.name}</b>
                            <p className="text-[11px] text-[#817b74]">
                              {TYPE_HINT[candidate.type] || "Secure funding method"}
                              {candidate.type === "crypto" && candidate.asset ? ` · ${candidate.asset}${candidate.network ? ` (${candidate.network})` : ""}` : ""}
                            </p>
                          </div>
                          <div className={`h-4 w-4 rounded-full border-2 ${method?.id === candidate.id ? "border-[#e4002e] bg-[#e4002e]" : "border-[#c4c8cc]"}`} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-5 flex gap-2">
                  <button onClick={() => setStep(1)} className="rounded-[3px] border px-5 py-3 font-bold">Back</button>
                  <button disabled={!method} onClick={() => setStep(3)} className="flex-1 rounded-[3px] bg-[#131315] py-3 font-bold text-white disabled:opacity-50">Continue</button>
                </div>
              </div>
            )}

            {/* ------------------------------------------------ 3. amount */}
            {step === 3 && (
              <div>
                <label className="text-xs font-bold uppercase text-[#817b74]">Amount</label>
                <div className="mt-2 flex overflow-hidden rounded-[3px] border border-[#dcd7d0]">
                  <input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="flex-1 px-4 py-4 text-lg font-bold outline-none" />
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="border-l border-[#dcd7d0] bg-[#f4f5f6] px-4 font-bold">
                    <option>USD</option><option>EUR</option><option>GBP</option>
                  </select>
                </div>
                {method && (method.minAmount !== null || method.maxAmount !== null) && (
                  <p className="mt-2 text-xs text-[#817b74]">Limits: {method.minAmount ?? "no minimum"} – {method.maxAmount ?? "no maximum"} {currency}</p>
                )}
                {promo && bonus > 0 && (
                  <div className="mt-5 rounded-[5px] border border-[#f0dfb5] bg-[#fff9ed] p-4">
                    <div className="flex gap-2"><Gift size={17} className="text-[#e4002e]" /><div><b className="text-sm">{promo.name}</b><p className="text-xs text-[#6d6963]">{promo.bonusPercent}% bonus · minimum {promo.minDeposit} {currency}</p></div></div>
                    <input value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Promo code" className="mt-3 w-full rounded-lg border px-3 py-2.5" />
                    <p className="mt-2 text-xs font-bold text-[#16884a]">Estimated bonus: +{bonus.toFixed(2)} {currency}</p>
                  </div>
                )}
                <div className="mt-5 flex gap-2">
                  <button onClick={() => setStep(2)} className="rounded-[3px] border px-5 py-3 font-bold">Back</button>
                  <button disabled={!Number.isFinite(value) || value <= 0} onClick={() => setStep(4)} className="flex-1 rounded-[3px] bg-[#131315] py-3 font-bold text-white disabled:opacity-50">Review</button>
                </div>
              </div>
            )}

            {/* ------------------------------------------------ 4. pay */}
            {step === 4 && method && (
              <div>
                <p className="text-xs font-bold uppercase text-[#817b74]">Review &amp; pay</p>
                <div className="mt-3 divide-y rounded-[5px] border">
                  <div className="flex justify-between p-4"><span className="text-sm text-[#817b74]">Region</span><b>{countryName(country)}</b></div>
                  <div className="flex justify-between p-4"><span className="text-sm text-[#817b74]">Method</span><div className="flex items-center gap-2"><BrandMark method={method} size={22} /><b>{method.name}</b></div></div>
                  <div className="flex justify-between p-4"><span className="text-sm text-[#817b74]">Deposit</span><b>{value.toFixed(2)} {currency}</b></div>
                  {bonus > 0 && <div className="flex justify-between p-4"><span className="text-sm text-[#817b74]">Estimated bonus</span><b className="text-[#16884a]">+{bonus.toFixed(2)} {currency}</b></div>}
                </div>

                {/* ---- card ---- */}
                {method.type === "card" && (
                  <div className="mt-4 rounded-[5px] bg-[#f4f5f6] p-4 text-sm">
                    You will be redirected to the payment provider&apos;s secure checkout. The provider confirms the
                    payment server-side; your balance is credited only after review.
                  </div>
                )}

                {/* ---- crypto: address + declaration ---- */}
                {isCrypto && (
                  <div className="mt-4 rounded-[5px] bg-[#f4f5f6] p-4">
                    {!method.walletAddress && (
                      <p className="rounded-lg border border-[#efc5c8] bg-[#fff5f5] p-3 text-[12px] leading-5 text-[#9f1722]">
                        <b>No receiving address is configured for this network.</b> Do not send funds to any address you
                        found elsewhere. Support will supply a verified address, or choose another method.
                      </p>
                    )}
                    {method.walletAddress ? (
                      <>
                        <div className="flex gap-4">
                          <div className="h-fit rounded-[3px] border bg-white p-2.5"><QRCodeSVG value={method.walletAddress} size={124} level="M" /></div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2"><BrandMark method={method} size={26} /><b className="text-sm">{method.asset || "Crypto"}{method.network ? ` · ${method.network}` : ""}</b></div>
                            <p className="mt-1 text-xs text-[#6d6963]">Send only {method.asset || "the same asset"} on {method.network || "the configured network"}. Sending another asset on another network is unrecoverable.</p>
                          </div>
                        </div>
                        <div className="mt-3 flex gap-2">
                          <code className="flex-1 break-all rounded-lg border bg-white p-3 text-xs">{method.walletAddress}</code>
                          <button onClick={() => void copy(method.walletAddress!)} aria-label="Copy wallet address" className="flex items-center gap-1.5 rounded-lg bg-[#131315] px-4 text-xs font-bold text-white"><Copy size={14} /> Copy</button>
                        </div>
                      </>
                    ) : (
                      <div className="rounded-[3px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        <AlertTriangle className="mr-1 inline" size={15} />
                        This crypto method has no receiving address configured. Do not send funds — an operator must set the address first.
                      </div>
                    )}

                    <div className="mt-4 space-y-3 border-t border-[#eef0f1] pt-4">
                      <div>
                        <label htmlFor="txHash" className="text-[11px] font-bold uppercase text-[#817b74]">Transaction hash (optional now, required to verify)</label>
                        <input id="txHash" value={txHash} onChange={(e) => setTxHash(e.target.value.trim())} placeholder="0x… or the network transaction id" className="mt-1.5 w-full rounded-lg border border-[#dcd7d0] px-3 py-2.5 font-mono text-xs outline-none focus:border-[#e4002e]" />
                        <p className="mt-1 text-[11px] text-[#817b74]">A hash can only be used once. Paying from an exchange may delay it — submit the hash when you have it.</p>
                      </div>
                      <div>
                        <label htmlFor="senderAddress" className="text-[11px] font-bold uppercase text-[#817b74]">Sending wallet address (optional)</label>
                        <input id="senderAddress" value={senderAddress} onChange={(e) => setSenderAddress(e.target.value.trim())} placeholder="Wallet you are sending from" className="mt-1.5 w-full rounded-lg border border-[#dcd7d0] px-3 py-2.5 font-mono text-xs outline-none focus:border-[#e4002e]" />
                      </div>
                    </div>
                    {method.instructions && <p className="mt-3 text-xs text-[#6d6963]">{method.instructions}</p>}
                  </div>
                )}

                {/* ---- instant transfer: details on request ---- */}
                {isRequestBased && (
                  <div className="mt-4 rounded-[5px] bg-[#f4f5f6] p-4">
                    <div className="flex items-center gap-2"><Wallet size={17} className="text-[#e4002e]" /><b className="text-sm">Receiving details are issued on request</b></div>
                    <p className="mt-1 text-xs text-[#6d6963]">
                      For {method.name} the receiving account is not published. Request it and an operator issues it to
                      you — it expires so a rotated account is never shown as current.
                    </p>

                    {!issued && (
                      <>
                        <button onClick={() => void requestDetails()} disabled={requesting} className="mt-3 flex items-center gap-2 rounded-lg bg-[#131315] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                          {requesting ? <Loader2 size={14} className="animate-spin" /> : <Clock3 size={14} />} Request deposit details
                        </button>
                        {requestMessage && <p className="mt-2 text-xs text-[#6d6963]">{requestMessage}</p>}
                        {detailRequest?.status === "pending" && (
                          <p className="mt-2 text-xs font-semibold text-[#b97b12]">Request {detailRequest.id.slice(0, 8)} is pending review. This page checks for issued details automatically.</p>
                        )}
                        {detailRequest?.status === "declined" && (
                          <p className="mt-2 text-xs font-semibold text-[#9f1722]">Request declined{detailRequest.declineReason ? `: ${detailRequest.declineReason}` : "."}</p>
                        )}
                      </>
                    )}

                    {issued && (
                      <div className="mt-3 space-y-1 text-xs">
                        {[
                          ["Account name", issued.accountName],
                          ["Account / handle", issued.accountOrHandle],
                          ["Bank", issued.bankName],
                          ["Reference", issued.reference],
                        ].filter(([, v]) => v).map(([label, v]) => (
                          <div key={label as string} className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5">
                            <span><b>{label}:</b> {v}</span>
                            <button onClick={() => void copy(String(v))} aria-label={`Copy ${label}`} className="p-1.5 text-[#6d6963] hover:text-[#e4002e]"><Copy size={14} /></button>
                          </div>
                        ))}
                        {issued.note && <p className="pt-1 text-[#6d6963]">{issued.note}</p>}
                        {detailRequest?.expiresAt && <p className="pt-1 font-semibold text-[#b97b12]">Valid until {new Date(detailRequest.expiresAt).toUTCString()}.</p>}
                      </div>
                    )}
                  </div>
                )}

                {/* ---- bank with published details ---- */}
                {method.type === "bank" && !isRequestBased && (
                  <div className="mt-4 space-y-1 rounded-[5px] bg-[#f4f5f6] p-4 text-xs">
                    {[["Bank", method.bankName], ["Account name", method.bankAccountName], ["Account number", method.bankAccount], ["Routing", method.bankRouting], ["SWIFT / BIC", method.bankSwift]]
                      .filter(([, v]) => v)
                      .map(([label, v]) => (
                        <div key={label as string} className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5">
                          <span><b>{label}:</b> {v}</span>
                          <button onClick={() => void copy(String(v))} aria-label={`Copy ${label}`} className="p-1.5 text-[#6d6963] hover:text-[#e4002e]"><Copy size={14} /></button>
                        </div>
                      ))}
                    {method.instructions && <p className="pt-2">{method.instructions}</p>}
                  </div>
                )}

                {/* ---- other published payee ---- */}
                {method.type === "other" && method.payeeAccount && (
                  <div className="mt-4 rounded-[5px] bg-[#f4f5f6] p-4">
                    <div className="flex items-center gap-2"><BrandMark method={method} size={26} /><b className="text-sm">Pay with {method.name}</b></div>
                    <div className="mt-3 flex gap-2">
                      <code className="flex-1 break-all rounded-lg border bg-white p-3 text-xs">{method.payeeAccount}</code>
                      <button onClick={() => void copy(String(method.payeeAccount))} aria-label="Copy recipient account" className="flex items-center gap-1.5 rounded-lg bg-[#131315] px-4 text-xs font-bold text-white"><Copy size={14} /> Copy</button>
                    </div>
                    {method.payeeName && <p className="mt-2 text-xs"><b>Account name:</b> {method.payeeName}</p>}
                  </div>
                )}

                {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}
                {verifyBanner}

                <div className="mt-5 flex gap-2">
                  <button onClick={() => setStep(3)} className="rounded-[3px] border px-5 py-3 font-bold">Back</button>
                  <button
                    disabled={paying || (isRequestBased && !issued)}
                    onClick={() => void submit()}
                    className="flex-1 rounded-[3px] bg-[#e4002e] py-3 font-bold text-white disabled:opacity-50"
                  >
                    {paying ? <><Loader2 size={16} className="mr-1 inline animate-spin" /> Submitting…</> : method.type === "card" ? "Pay with card" : "Submit funding request"}
                  </button>
                </div>
                <p className="mt-3 text-[11px] leading-5 text-[#817b74]">
                  Submitting records a <b>pending</b> request. No balance is credited automatically, and no payout is
                  sent automatically either.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Sidebar */}
        <aside className="space-y-4">
          <section className="rounded-[6px] border border-[#eef0f1] bg-white p-5">
            <h2 className="text-sm font-black">How crediting works</h2>
            <ol className="mt-3 space-y-3 text-xs text-[#6d6963]">
              <li><b className="text-[#131315]">1. Submit.</b> Your request is stored as pending. Balance unchanged.</li>
              <li><b className="text-[#131315]">2. Verify.</b> The payment provider confirms a card, or an operator checks the transfer.</li>
              <li><b className="text-[#131315]">3. Credit.</b> Balance updates once, with an audit record. Repeat approvals do nothing.</li>
            </ol>
          </section>
          <section className="rounded-[6px] border border-[#eef0f1] bg-white p-5">
            <h2 className="text-sm font-black">Need help?</h2>
            <p className="mt-2 text-xs leading-5 text-[#6d6963]">
              If a transfer is delayed, keep the transaction hash or provider reference — support will ask for it.
            </p>
            <Link href="/helpcenter/" className="mt-3 inline-flex text-xs font-bold text-[#e4002e]">Browse the help centre</Link>
          </section>
        </aside>
      </main>
    </div>
  );
}
