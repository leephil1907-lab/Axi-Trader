"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { AxiLogo } from "@/components/AxiLogo";
import { GoogleGlyph } from "@/components/GoogleGlyph";
import { setClientUser } from "@/lib/client-auth";

/**
 * Sign-in, in two stages.
 *
 *   stage "credentials" — email + password + "remember this device".
 *   stage "mfa"         — a six-digit code, or an authenticator code, or one of
 *                         the saved backup codes; resend with a visible timer.
 *
 * The server — not this page — decides whether a second factor is needed, so a
 * browser that never asks for a code cannot skip it by knowing a URL.
 */

type MfaState = {
  channel: string;
  sentTo: string;
  smsAvailable: boolean;
  smsTo: string | null;
  totpAvailable: boolean;
  recoveryAvailable: boolean;
  expiresInSeconds: number;
  resendAvailableInSeconds: number;
  delivery?: string;
};

export default function LoginPage() {
  const router = useRouter();
  const [stage, setStage] = useState<"credentials" | "mfa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [mfa, setMfa] = useState<MfaState | null>(null);
  const [factor, setFactor] = useState<"code" | "totp" | "recovery">("code");
  const [code, setCode] = useState("");
  const [totp, setTotp] = useState("");
  const [recovery, setRecovery] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [googleReady, setGoogleReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const firstField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const preset = params.get("email");
    if (preset) setEmail(preset);
    if (params.get("reset") === "1") setNotice("Your password was changed. Sign in with the new one.");
    if (params.get("verified") === "1") setNotice("Your email is verified. Sign in to continue.");
    firstField.current?.focus();

    fetch("/api/auth/google/status/", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { configured: false }))
      .then((data: { configured?: boolean }) => setGoogleReady(Boolean(data.configured)))
      .catch(() => setGoogleReady(false));
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  useEffect(() => {
    if (stage !== "mfa") return;
    if (factor === "code") codeField.current?.focus();
  }, [stage, factor]);

  function redirectTarget(): string {
    const requested = new URLSearchParams(window.location.search).get("redirect");
    return requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "";
  }

  function finish(data: { user: unknown; next?: string }) {
    setClientUser(data.user);
    const requested = redirectTarget();
    // An unfinished application always resumes the wizard, even if another page
    // was requested: the remaining steps are what unlock funding.
    const incomplete = data.next === "/onboarding/";
    router.replace(incomplete ? "/onboarding/" : requested || data.next || "/dashboard/");
  }

  async function submitCredentials(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) { setError("Enter your email and password."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, rememberDevice }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 423) { setLocked(true); setError(data.error || "This account is temporarily locked."); return; }
      if (!response.ok) { setError(data.error || "Email or password is incorrect."); return; }
      if (data.step === "mfa") {
        setMfa(data.mfa);
        fetch("/api/auth/mfa/dev-code/")
          .then((response) => (response.ok ? response.json() : null))
          .then((payload: { code?: string } | null) => setPreviewCode(payload?.code ?? null))
          .catch(() => setPreviewCode(null));
        setResendIn(data.mfa?.resendAvailableInSeconds ?? 60);
        setStage("mfa");
        setCode("");
        setFactor("code");
        return;
      }
      finish(data);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitMfa(event: FormEvent) {
    event.preventDefault();
    setError("");
    const payload: Record<string, string | boolean> = { rememberDevice };
    if (factor === "code") {
      const digits = code.replace(/\D/g, "");
      if (digits.length !== 6) { setError("Enter all six digits."); return; }
      payload.code = digits;
    } else if (factor === "totp") {
      const digits = totp.replace(/\D/g, "");
      if (digits.length !== 6) { setError("Enter the six-digit code from your authenticator app."); return; }
      payload.totp = digits;
    } else {
      if (recovery.replace(/[^a-zA-Z0-9]/g, "").length < 8) { setError("Enter one of your saved backup codes."); return; }
      payload.recovery = recovery;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/mfa/verify/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.code === "NO_PENDING") {
          setStage("credentials");
          setError("Your sign-in session expired. Enter your password again.");
          return;
        }
        setError(data.error || "That code is not correct.");
        return;
      }
      finish(data);
    } catch {
      setError("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resendIn > 0 || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/auth/mfa/resend/", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error || "Could not send a new code."); return; }
      setMfa((current) => (current ? { ...current, sentTo: data.sentTo ?? current.sentTo, delivery: data.delivery } : current));
      setResendIn(60);
      setCode("");
      setNotice(`A new code is on its way to ${data.sentTo}.`);
      codeField.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function useSms() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/mfa/sms/", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setError(data.error || "Could not switch to SMS."); return; }
      setMfa((current) => (current ? { ...current, channel: "sms", smsAvailable: true, smsTo: data.sentTo } : current));
      setResendIn(60);
      setCode("");
      setFactor("code");
      setNotice(`Code sent by SMS to ${data.sentTo}.`);
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white px-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]";

  return (
    <main className="min-h-screen bg-[#131315] text-[#131315]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* ------------------------------ brand side ------------------------------ */}
        <section className="relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full bg-[#e4002e]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 h-[320px] w-[320px] rounded-full bg-[#e4002e]/15 blur-3xl" />
          <div className="relative text-white"><AxiLogo href="/" className="h-[26px] w-auto" /></div>
          <div className="relative text-white">
            <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-white/45">{"///"} Client portal</p>
            <h1 className="mt-4 max-w-[480px] text-[40px] font-normal leading-[1.05] tracking-[-.04em] xl:text-[52px]">
              Back to the markets, in one step.
            </h1>
            <p className="mt-5 max-w-[420px] text-[14px] leading-7 text-white/55">
              Live prices, your positions and funding in one place. Sign in with your email and password, then confirm it is you.
            </p>
            <ul className="mt-8 space-y-3 text-[12.5px] text-white/60">
              <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 text-[#f5c842]" /> Two-factor on every sign-in from a new device</li>
              <li className="flex items-center gap-2.5"><LockKeyhole className="h-4 w-4 text-[#f5c842]" /> Sessions in httpOnly cookies, revocable instantly</li>
              <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-[#f5c842]" /> An email whenever a new device signs in</li>
            </ul>
          </div>
          <p className="relative max-w-[420px] text-[11px] leading-5 text-white/30">
            Over-the-counter derivatives are leveraged products and carry a high level of risk to your capital. Trading is not suitable for everyone.
          </p>
        </section>

        {/* ------------------------------ form side ------------------------------ */}
        <section className="flex flex-col bg-white">
          <div className="flex items-center justify-between border-b border-[#eef0f1] px-6 py-4 lg:hidden">
            <span className="text-[#131315]"><AxiLogo href="/" className="h-[24px] w-auto" /></span>
            {/* The reference site puts the primary CTA in the mobile header on every
                page, including the signed-out ones. Same treatment here. */}
            <Link href="/register/" className="rounded-[3px] bg-[#e4002e] px-4 py-2 text-[12px] font-bold text-white">Open account</Link>
          </div>

          <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-10">
            {stage === "credentials" ? (
              <>
                <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Client portal</p>
                <h2 className="mt-3 text-[32px] font-normal leading-[1.1] tracking-[-.035em]">Sign in to continue.</h2>
                <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
                  New to Axi?{" "}
                  <Link href="/register/" className="font-bold text-[#e4002e] underline">Open an account</Link>{" "}
                  — it takes a few minutes.
                </p>

                {notice && (
                  <div role="status" className="mt-5 rounded-[4px] border border-[#cde7d4] bg-[#eef7f0] px-4 py-3 text-[12.5px] leading-5 text-[#16884a]">{notice}</div>
                )}
                {error && (
                  <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {error}
                      {error.toLowerCase().includes("locked") && (
                        <>
                          {" "}You can <Link href="/forgot-password/" className="font-bold underline">reset your password</Link> to regain access.
                        </>
                      )}
                    </span>
                  </div>
                )}

                <form onSubmit={submitCredentials} noValidate className="mt-6">
                  <label htmlFor="email" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Email address</label>
                  <input
                    id="email" ref={firstField} type="email" autoComplete="email" inputMode="email"
                    value={email} onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com" className={`mt-2 ${inputClass}`}
                  />

                  <div className="mt-4 flex items-center justify-between">
                    <label htmlFor="password" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Password</label>
                    <Link href="/forgot-password/" className="text-[11.5px] font-bold text-[#e4002e] hover:underline">Forgot password?</Link>
                  </div>
                  <div className="relative mt-2">
                    <input
                      id="password" type={showPassword ? "text" : "password"} autoComplete="current-password"
                      value={password} onChange={(event) => setPassword(event.target.value)}
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button" onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1 grid h-[44px] w-[44px] place-items-center rounded-[3px] text-[#54595e] hover:bg-[#f4f5f6]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  <label htmlFor="rememberDevice" className="mt-4 flex cursor-pointer items-center gap-2.5 text-[12.5px] text-[#242528]">
                    <input
                      id="rememberDevice" type="checkbox" checked={rememberDevice}
                      onChange={(event) => setRememberDevice(event.target.checked)}
                      className="h-4 w-4 accent-[#e4002e]"
                    />
                    Remember this device for 30 days
                  </label>

                  <button
                    type="submit" disabled={busy}
                    className="mt-6 flex h-[54px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[13px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {busy ? "Signing in…" : "Sign in"}{!busy && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                {googleReady && (
                  <>
                    <div className="my-5 flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#939699]">
                      <span className="h-px flex-1 bg-[#eef0f1]" /> or <span className="h-px flex-1 bg-[#eef0f1]" />
                    </div>
                    <a
                      href="/api/auth/google/start/"
                      className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[3px] border border-[#c4c8cc] text-[13px] font-bold text-[#131315] transition hover:border-[#131315]"
                    >
                      <GoogleGlyph /> Continue with Google
                    </a>
                  </>
                )}

                <p className="mt-6 text-[11px] leading-5 text-[#939699]">
                  Over-the-counter derivatives are leveraged products and carry a high level of risk. Make sure you understand the risks before trading.
                </p>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { setStage("credentials"); setError(""); setNotice(""); setMfa(null); }}
                  className="mb-5 inline-flex w-fit items-center gap-1.5 text-[12px] font-semibold text-[#54595e] hover:text-[#131315]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Use a different account
                </button>

                <span className="grid h-11 w-11 place-items-center rounded-full bg-[#fdf0f2] text-[#e4002e]"><KeyRound className="h-5 w-5" /></span>
                <h2 className="mt-4 text-[30px] font-normal leading-[1.1] tracking-[-.035em]">Confirm it is you.</h2>
                <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
                  {factor === "code" && <>We sent a 6-digit code to <strong className="text-[#131315]">{mfa?.sentTo || "your email"}</strong>.</>}
                  {factor === "totp" && "Enter the current code from your authenticator app."}
                  {factor === "recovery" && "Enter one of the backup codes you saved when you set up your authenticator."}
                </p>

                {notice && <div role="status" className="mt-4 rounded-[4px] border border-[#cde7d4] bg-[#eef7f0] px-4 py-3 text-[12.5px] leading-5 text-[#16884a]">{notice}</div>}
                {error && (
                  <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={submitMfa} noValidate className="mt-6">
                  {factor === "code" && (
                    <input
                      ref={codeField} value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-label="Six-digit code"
                      className="h-[64px] w-full rounded-[3px] border border-[#c4c8cc] bg-white text-center font-mono text-[28px] tracking-[.5em] outline-none focus:border-[#131315]"
                    />
                  )}
                  {factor === "totp" && (
                    <input
                      value={totp} onChange={(event) => setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-label="Authenticator code"
                      className="h-[64px] w-full rounded-[3px] border border-[#c4c8cc] bg-white text-center font-mono text-[28px] tracking-[.5em] outline-none focus:border-[#131315]"
                    />
                  )}
                  {factor === "recovery" && (
                    <>
                      <label htmlFor="recovery" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Backup code</label>
                      <input
                        id="recovery" value={recovery} onChange={(event) => setRecovery(event.target.value)}
                        autoComplete="one-time-code" placeholder="xxxx-xxxx"
                        className={`mt-2 ${inputClass} font-mono tracking-[.2em]`}
                      />
                    </>
                  )}

                  <label htmlFor="rememberDeviceMfa" className="mt-4 flex cursor-pointer items-center gap-2.5 text-[12.5px] text-[#242528]">
                    <input
                      id="rememberDeviceMfa" type="checkbox" checked={rememberDevice}
                      onChange={(event) => setRememberDevice(event.target.checked)}
                      className="h-4 w-4 accent-[#e4002e]"
                    />
                    Remember this device for 30 days
                  </label>

                  <button
                    type="submit" disabled={busy}
                    className="mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[13px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {busy ? "Checking…" : "Verify and sign in"}{!busy && <ArrowRight className="h-4 w-4" />}
                  </button>
                </form>

                <div className="mt-5 space-y-3 border-t border-[#eef0f1] pt-4 text-[12.5px]">
                  {factor === "code" && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={resend} disabled={resendIn > 0 || busy} className="font-bold text-[#e4002e] disabled:text-[#939699]">
                        {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                      </button>
                      {mfa?.smsAvailable && (
                        <button type="button" onClick={useSms} disabled={busy} className="font-bold text-[#54595e] hover:text-[#131315]">
                          Send by SMS
                        </button>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {factor !== "code" && (
                      <button type="button" onClick={() => { setFactor("code"); setError(""); }} className="font-semibold text-[#e4002e]">Use an emailed code</button>
                    )}
                    {factor !== "totp" && mfa?.totpAvailable && (
                      <button type="button" onClick={() => { setFactor("totp"); setError(""); }} className="font-semibold text-[#54595e]">Authenticator app</button>
                    )}
                    {factor !== "recovery" && mfa?.recoveryAvailable && (
                      <button type="button" onClick={() => { setFactor("recovery"); setError(""); }} className="font-semibold text-[#54595e]">Backup code</button>
                    )}
                  </div>
                  {previewCode && factor === "code" && (
                    <p className="rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                      <strong className="font-bold">Preview environment:</strong> your code is{" "}
                      <span className="font-mono text-[13px] font-bold tracking-[.2em] text-[#131315]">{previewCode}</span>.{" "}
                      <button type="button" onClick={() => setCode(previewCode)} className="font-bold text-[#e4002e] underline">Use this code</button>
                    </p>
                  )}
                  {mfa?.delivery === "log" && !previewCode && (
                    <p className="rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                      <strong className="font-bold">Preview environment:</strong> no email provider is configured, so the code appears in the server log.
                    </p>
                  )}
                </div>
              </>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#eef0f1] pt-5 text-[11.5px] font-medium text-[#54595e]">
              <Link href="/register/" className="hover:text-[#131315]">Open account</Link>
              <Link href="/helpcenter/" className="hover:text-[#131315]">Help centre</Link>
              <Link href="/legal/" className="hover:text-[#131315]">Legal</Link>
              <span className="ml-auto text-[#939699]">EN · Global</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
