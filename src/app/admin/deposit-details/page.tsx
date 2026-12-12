"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Check, Clock, Loader2, Send, X } from "lucide-react";
import { apiFetch } from "@/lib/client-auth";

/**
 * Admin: deposit-detail requests.
 *
 * Issuing here is the only way a client ever sees an instant-transfer receiving
 * account. The account is stored with an expiry and attributed to the admin who
 * issued it. Issuing details is not a payment confirmation — the funding record is
 * still verified separately.
 */

type Row = {
  id: string;
  methodKey: string;
  amount: number;
  currency: string;
  status: string;
  effectiveStatus: string;
  createdAt: string;
  expiresAt: string | null;
  issuedBy: string | null;
  declineReason: string | null;
  user?: { email: string; name: string | null; firstName: string | null };
};

const emptyDetails = { accountName: "", accountOrHandle: "", bankName: "", reference: "", note: "" };

export default function AdminDepositDetailsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [details, setDetails] = useState(emptyDetails);
  const [busy, setBusy] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/api/admin/deposit-details/?status=${status}`, {});
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load requests");
      setRows(data.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  const act = async (id: string, action: "issue" | "decline") => {
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/admin/deposit-details/", {
        method: "PATCH",
        body: JSON.stringify(action === "issue" ? { id, action, details } : { id, action, reason: declineReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setActiveId(null);
      setDetails(emptyDetails);
      setDeclineReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#17191a]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/admin/" className="rounded-lg border border-[#e5e3df] bg-white p-2 hover:bg-[#f6f4f0]" aria-label="Back to admin"><ArrowLeft size={18} /></Link>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">Admin</p>
            <h1 className="text-2xl font-black">Deposit detail requests</h1>
          </div>
        </div>

        <p className="mt-3 max-w-[640px] text-[13px] leading-6 text-[#54585a]">
          Instant-transfer methods (Skrill, Neteller and similar) do not publish a receiving account. Issue it here and
          the client sees it until it expires. Issuing details is <b>not</b> a payment confirmation — the funding record
          is verified separately before any balance changes.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {["pending", "issued", "declined", "all"].map((option) => (
            <button key={option} onClick={() => setStatus(option)} className={`rounded-[3px] border px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[.1em] ${status === option ? "border-[#e4002e] bg-[#e4002e] text-white" : "border-[#e5e3df] bg-white text-[#54585a]"}`}>
              {option}
            </button>
          ))}
        </div>

        {error && <p className="mt-4 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] p-3 text-[13px] text-[#9f1722]">{error}</p>}

        <div className="mt-5 space-y-3">
          {loading && <p className="text-[13px] text-[#54585a]"><Loader2 className="mr-2 inline animate-spin" size={15} /> Loading…</p>}
          {!loading && rows.length === 0 && <p className="rounded-[6px] border border-[#e5e3df] bg-white p-5 text-[13px] text-[#54585a]">No {status} requests.</p>}

          {rows.map((row) => (
            <div key={row.id} className="rounded-[6px] border border-[#e5e3df] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-extrabold">{row.methodKey} · {row.amount > 0 ? `${row.amount.toFixed(2)} ${row.currency}` : "amount not specified"}</p>
                  <p className="mt-1 text-[12px] text-[#54585a]">{row.user?.email || "unknown client"} · requested {new Date(row.createdAt).toUTCString()}</p>
                  {row.issuedBy && <p className="mt-1 text-[11px] text-[#8a8d8e]">Issued by {row.issuedBy}{row.expiresAt ? ` · expires ${new Date(row.expiresAt).toUTCString()}` : ""}</p>}
                  {row.declineReason && <p className="mt-1 text-[11px] text-[#9f1722]">Declined: {row.declineReason}</p>}
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${row.effectiveStatus === "pending" ? "bg-[#fff9ed] text-[#8a5b10]" : row.effectiveStatus === "issued" ? "bg-[#eef7f0] text-[#16884a]" : "bg-[#f6f4f0] text-[#54585a]"}`}>
                  {row.effectiveStatus}
                </span>
              </div>

              {row.status === "pending" && (
                <div className="mt-4 border-t border-[#ececee] pt-4">
                  {activeId === row.id ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([
                        ["accountName", "Account name"],
                        ["accountOrHandle", "Account / handle (required)"],
                        ["bankName", "Bank (optional)"],
                        ["reference", "Reference (optional)"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="text-[11px] font-bold uppercase tracking-wider text-[#54585a]">
                          {label}
                          <input
                            value={details[key]}
                            onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
                            className="mt-1.5 w-full rounded-[4px] border border-[#d8d5cf] px-3 py-2.5 text-[13px] font-normal normal-case tracking-normal outline-none focus:border-[#e4002e]"
                          />
                        </label>
                      ))}
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#54585a] sm:col-span-2">
                        Note shown to the client (optional)
                        <input value={details.note} onChange={(e) => setDetails({ ...details, note: e.target.value })} className="mt-1.5 w-full rounded-[4px] border border-[#d8d5cf] px-3 py-2.5 text-[13px] font-normal normal-case tracking-normal outline-none focus:border-[#e4002e]" />
                      </label>
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <button onClick={() => void act(row.id, "issue")} disabled={busy || !details.accountOrHandle.trim()} className="inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em] text-white disabled:opacity-50">
                          {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Issue details
                        </button>
                        <button onClick={() => { setActiveId(null); setDetails(emptyDetails); }} className="rounded-[3px] border border-[#d8d5cf] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em]">Cancel</button>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#54585a]">
                          Decline reason
                          <input value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} className="mt-1.5 w-full rounded-[4px] border border-[#d8d5cf] px-3 py-2.5 text-[13px] font-normal normal-case tracking-normal outline-none focus:border-[#e4002e]" />
                        </label>
                        <button onClick={() => void act(row.id, "decline")} disabled={busy || !declineReason.trim()} className="mt-2 inline-flex items-center gap-2 rounded-[3px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em] text-[#9f1722] disabled:opacity-50">
                          <X size={14} /> Decline
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => { setActiveId(row.id); setDetails(emptyDetails); }} className="inline-flex items-center gap-2 rounded-[3px] bg-[#17191a] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em] text-white">
                        <Check size={14} /> Issue details
                      </button>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8a8d8e]"><Clock size={13} /> Waiting on you</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="mt-6 flex items-start gap-2 text-[11px] leading-5 text-[#8a8d8e]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Never issue details you have not verified. These are real receiving accounts, and they expire so a rotated
          account is never presented as current.
        </p>
      </div>
    </div>
  );
}
