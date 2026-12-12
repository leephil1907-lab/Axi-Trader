"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, Plug, RefreshCw, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/client-auth";

/**
 * Integration health. Every row is the result of a real call to the provider,
 * not an assumption based on whether an environment variable is set — a mistyped
 * key looks configured until something tries to use it.
 */

type Status = "connected" | "configured" | "misconfigured" | "not_configured" | "unavailable";
type Row = { status: Status; detail: string };
type Payload = {
  checkedAt: string;
  integrations: Record<string, Row>;
  receiving: Array<{ key: string; name: string; kind: string; enabled: boolean; network: string | null; configured: boolean; detail: string }>;
};

const LABELS: Record<string, string> = {
  stripe: "Card payments (Stripe)",
  telegram: "Operator alerts (Telegram)",
  resend: "Email (Resend)",
  google: "Google sign-in",
  broker: "Order execution broker",
  marketData: "Two-sided market data",
};

function tone(status: Status) {
  if (status === "connected") return { chip: "bg-[#eef7f0] text-[#16884a]", Icon: CheckCircle2 };
  if (status === "configured") return { chip: "bg-[#eef2fb] text-[#2a4f9b]", Icon: Plug };
  if (status === "not_configured") return { chip: "bg-[#f6f4f0] text-[#54585a]", Icon: XCircle };
  return { chip: "bg-[#fff5f5] text-[#9f1722]", Icon: AlertTriangle };
}

export default function AdminIntegrationsPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/admin/integrations/", {});
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not run the checks");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the checks");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#17191a]">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/admin/" className="rounded-lg border border-[#e5e3df] bg-white p-2 hover:bg-[#f6f4f0]" aria-label="Back to admin"><ArrowLeft size={18} /></Link>
          <div className="flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#e4002e]">Admin</p>
            <h1 className="text-2xl font-black">Integrations</h1>
          </div>
          <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-[3px] border border-[#d8d5cf] bg-white px-3.5 py-2.5 text-[11px] font-extrabold uppercase tracking-[.1em] disabled:opacity-50">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Re-check
          </button>
        </div>

        <p className="mt-3 max-w-[640px] text-[13px] leading-6 text-[#54585a]">
          These checks call each provider. A key that exists but is rejected shows as <b>misconfigured</b>, and the
          dependent feature stays unavailable until it is replaced — nothing is simulated in the meantime.
        </p>

        {error && <p className="mt-4 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] p-3 text-[13px] text-[#9f1722]">{error}</p>}

        {data && (
          <>
            <p className="mt-4 text-[11px] text-[#8a8d8e]">Checked {new Date(data.checkedAt).toUTCString()}</p>
            <div className="mt-4 space-y-3">
              {Object.entries(data.integrations).map(([key, row]) => {
                const { chip, Icon } = tone(row.status);
                return (
                  <div key={key} className="rounded-[6px] border border-[#e5e3df] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-[14px] font-extrabold">{LABELS[key] || key}</p>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${chip}`}>
                        <Icon size={12} /> {row.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-[12.5px] leading-6 text-[#54585a]">{row.detail}</p>
                  </div>
                );
              })}
            </div>

            <h2 className="mt-8 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#8a8d8e]">Receiving accounts</h2>
            <div className="mt-3 divide-y divide-[#ececee] rounded-[6px] border border-[#e5e3df] bg-white">
              {data.receiving.map((row) => (
                <div key={row.key} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-[13px] font-bold">{row.name}{row.network ? ` · ${row.network}` : ""}</p>
                    <p className="text-[11px] text-[#8a8d8e]">{row.detail}</p>
                  </div>
                  <div className="flex gap-2">
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${row.enabled ? "bg-[#eef7f0] text-[#16884a]" : "bg-[#f6f4f0] text-[#54585a]"}`}>{row.enabled ? "Enabled" : "Disabled"}</span>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${row.configured ? "bg-[#eef7f0] text-[#16884a]" : "bg-[#fff9ed] text-[#8a5b10]"}`}>{row.configured ? "Address set" : "No address"}</span>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-6 text-[11px] leading-5 text-[#8a8d8e]">
              Receiving addresses are managed in <Link href="/admin/funding/" className="font-bold text-[#e4002e]">payment methods</Link>. Changing an address takes effect immediately for new deposits; requests already submitted keep the details they were shown.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
