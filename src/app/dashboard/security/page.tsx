"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, KeyRound, Loader2, LogOut, MonitorSmartphone, ShieldCheck } from "lucide-react";
import { AxiAppShell } from "@/components/AxiAppShell";
import { apiFetch } from "@/lib/client-auth";

/**
 * Account security, in the portal's language: white cards on cream, uppercase
 * micro-labels, flat controls, red primary actions.
 *
 * Every control here is backed by a real server operation. Nothing is a
 * placeholder: changing the password verifies the current one and revokes other
 * sessions; revocation deletes session rows scoped to this account.
 */

type SessionRow = {
  id: string;
  fingerprint: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
};

type SecurityPayload = {
  hasPassword: boolean;
  lastLogin: string | null;
  kycStatus: string;
  linkedProviders: Array<{ provider: string; email: string | null; emailVerified: boolean; createdAt: string }>;
  sessions: SessionRow[];
};

function describeDevice(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) && !/Chrome/.test(ua) ? "Safari" : /Firefox\//.test(ua) ? "Firefox" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export default function SecurityPage() {
  const [data, setData] = useState<SecurityPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await apiFetch("/api/user/security/", {});
      if (res.status === 401) { window.location.assign("/login/?redirect=/dashboard/security/"); return; }
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not load your security settings");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your security settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setError(""); setNotice("");
    if (newPassword !== confirmPassword) { setError("The new passwords do not match."); return; }
    setBusy(true);
    try {
      const res = await apiFetch("/api/user/security/", { method: "PATCH", body: JSON.stringify({ currentPassword, newPassword }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not change your password");
      setNotice(body.message || "Password changed.");
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change your password");
    } finally {
      setBusy(false);
    }
  }

  async function revokeOthers() {
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await apiFetch("/api/user/security/", { method: "POST", body: JSON.stringify({ action: "revoke_others" }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not revoke sessions");
      setNotice(body.revoked ? `${body.revoked} other session${body.revoked === 1 ? "" : "s"} signed out.` : "There were no other sessions to sign out.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke sessions");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(sessionId: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await apiFetch("/api/user/security/", { method: "POST", body: JSON.stringify({ action: "revoke", sessionId }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not sign that session out");
      setNotice("Session signed out.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign that session out");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-[#f6f4f0]"><div className="h-9 w-9 animate-spin rounded-full border-2 border-[#e4002e] border-t-transparent" /></div>;
  }

  const otherSessions = data?.sessions.filter((s) => !s.current) || [];

  return (
    <AxiAppShell active="Home">
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Security</p>
          <h1 className="mt-2 text-[30px] font-extrabold tracking-[-.03em]">Account security</h1>
          <p className="mt-2 max-w-[620px] text-[13px] leading-6 text-[#54585a]">
            Manage your password and the devices signed in to this account. Changes take effect immediately on the server.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1100px] px-4 py-7 sm:px-6 lg:px-8">
        {error && <div role="alert" className="mb-5 flex gap-3 rounded-[3px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[13px] text-[#9f1722]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</div>}
        {notice && <div className="mb-5 flex gap-3 rounded-[3px] border border-[#c9e6d3] bg-[#f2fbf5] px-4 py-3 text-[13px] text-[#0f7a44]"><Check className="mt-0.5 h-4 w-4 shrink-0" />{notice}</div>}

        <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          {/* password */}
          <section className="rounded-[3px] border border-[#e5e3df] bg-white">
            <div className="flex items-center gap-2.5 border-b border-[#eeeae4] px-5 py-4">
              <KeyRound className="h-4 w-4 text-[#e4002e]" />
              <h2 className="text-[15px] font-extrabold">Password</h2>
            </div>
            <div className="p-5">
              {!data?.hasPassword ? (
                <div className="rounded-[3px] border border-[#f0dfb5] bg-[#fff9ed] p-4 text-[12.5px] leading-6 text-[#8a6d00]">
                  This account signs in with Google and has no password yet. Use{" "}
                  <Link href="/forgot-password/" className="font-bold underline">Forgot password</Link> to set one, then you can manage it here.
                </div>
              ) : (
                <form onSubmit={changePassword} className="space-y-4">
                  <div>
                    <label htmlFor="currentPassword" className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#54585a]">Current password</label>
                    <input id="currentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required className="h-11 w-full rounded-[3px] border border-[#d3d1cc] px-3.5 text-[13px] outline-none focus:border-[#17191a]" />
                  </div>
                  <div>
                    <label htmlFor="newPassword" className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#54585a]">New password</label>
                    <input id="newPassword" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required className="h-11 w-full rounded-[3px] border border-[#d3d1cc] px-3.5 text-[13px] outline-none focus:border-[#17191a]" />
                    <p className="mt-1.5 text-[11px] text-[#8a8d8e]">At least 8 characters with uppercase, lowercase, a number and a symbol.</p>
                  </div>
                  <div>
                    <label htmlFor="confirmPassword" className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[.12em] text-[#54585a]">Confirm new password</label>
                    <input id="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required className="h-11 w-full rounded-[3px] border border-[#d3d1cc] px-3.5 text-[13px] outline-none focus:border-[#17191a]" />
                  </div>
                  <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026] disabled:opacity-60">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Change password
                  </button>
                  <p className="text-[11px] leading-5 text-[#8a8d8e]">Changing your password signs out every other device.</p>
                </form>
              )}
            </div>
          </section>

          {/* summary */}
          <section className="rounded-[3px] border border-[#e5e3df] bg-white">
            <div className="flex items-center gap-2.5 border-b border-[#eeeae4] px-5 py-4">
              <ShieldCheck className="h-4 w-4 text-[#e4002e]" />
              <h2 className="text-[15px] font-extrabold">Account status</h2>
            </div>
            <dl className="divide-y divide-[#eeeae4]">
              {[
                ["Identity verification", (data?.kycStatus || "not_started").replace("_", " ")],
                ["Last sign-in", data?.lastLogin ? new Date(data.lastLogin).toLocaleString() : "No sign-in recorded"],
                ["Sign-in method", data?.hasPassword ? "Email and password" : "Google"],
                ["Linked providers", data?.linkedProviders.length ? data.linkedProviders.map((p) => p.provider).join(", ") : "None"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <dt className="text-[11.5px] text-[#54585a]">{label}</dt>
                  <dd className="text-[12px] font-bold capitalize">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-[#eeeae4] p-5">
              <Link href="/verify/" className="text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Verification centre →</Link>
            </div>
          </section>
        </div>

        {/* sessions */}
        <section className="mt-5 rounded-[3px] border border-[#e5e3df] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeae4] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <MonitorSmartphone className="h-4 w-4 text-[#e4002e]" />
              <div>
                <h2 className="text-[15px] font-extrabold">Signed-in devices</h2>
                <p className="mt-0.5 text-[11px] text-[#54585a]">{data?.sessions.length || 0} active session{(data?.sessions.length || 0) === 1 ? "" : "s"} on this account</p>
              </div>
            </div>
            <button onClick={() => void revokeOthers()} disabled={busy || otherSessions.length === 0} className="inline-flex h-10 items-center gap-2 rounded-[3px] border border-[#d3d1cc] px-4 text-[10px] font-extrabold uppercase tracking-[.12em] hover:bg-[#faf9f7] disabled:opacity-50">
              <LogOut className="h-3.5 w-3.5" /> Sign out other devices
            </button>
          </div>
          <div className="divide-y divide-[#eeeae4]">
            {(data?.sessions || []).map((session) => (
              <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-extrabold">
                    {describeDevice(session.userAgent)}
                    {session.current && <span className="ml-2 rounded-full bg-[#eef7f0] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#16884a]">This device</span>}
                  </p>
                  <p className="mt-0.5 break-all text-[11px] text-[#8a8d8e]">
                    {session.ipAddress || "IP not recorded"} · started {new Date(session.createdAt).toLocaleString()} · expires {new Date(session.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                {!session.current && (
                  <button onClick={() => void revoke(session.id)} disabled={busy} className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#e4002e] disabled:opacity-50">Sign out</button>
                )}
              </div>
            ))}
            {(data?.sessions.length || 0) === 0 && <p className="px-5 py-8 text-[12px] text-[#54585a]">No active sessions were found for this account.</p>}
          </div>
        </section>

        <div className="mt-5 flex items-start gap-3 rounded-[3px] border border-[#e5e3df] bg-[#faf9f7] p-5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b97b12]" />
          <p className="text-[11.5px] leading-6 text-[#54585a]">
            We will never ask for your password, a one-time code, or wallet keys by email, phone or chat. If someone does, stop and contact{" "}
            <Link href="/contact/" className="font-bold text-[#e4002e]">support</Link>.
          </p>
        </div>
      </div>
    </AxiAppShell>
  );
}
