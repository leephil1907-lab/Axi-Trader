"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck,
} from "lucide-react";
import { AxiLogo } from "@/components/AxiLogo";

/**
 * Steps 2 and 3 of account recovery.
 *
 *   stage "code"     — the 6-digit code from the email.
 *   stage "mfa"      — the second factor: authenticator, backup code, or a
 *                      step-up code emailed after the reset code is accepted.
 *   stage "password" — only reachable with a server-signed ticket (httpOnly
 *                      cookie) that proves both earlier stages.
 *
 * Every stage is enforced by the API, not by this component; hiding a panel is
 * never the control.
 */

type MfaState = {
  email: string;
  sentTo: string;
  totpAvailable: boolean;
  smsAvailable: boolean;
  smsTo: string | null;
  delivery: string;
  expiresInSeconds: number;
};

const PASSWORD_RULES = [
  { test: (value: string) => value.length >= 10, label: "10+ characters" },
  { test: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value), label: "Upper and lower case" },
  { test: (value: string) => /[0-9]/.test(value), label: "A number" },
];

const inputClass =
  "h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white px-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]";

function ResetFlow() {
  const [stage, setStage] = useState<"code" | "mfa" | "password" | "done">("code");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState<MfaState | null>(null);
  const [factor, setFactor] = useState<"code" | "totp" | "recovery">("code");
  const [totp, setTotp] = useState("");
  const [recovery, setRecovery] = useState("");
  const [stepUp, setStepUp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revoked, setRevoked] = useState<number | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("email");
    if (requested) setEmail(requested);
    // The emailed link carries the code; pre-fill it so the link is one tap.
    const preset = params.get("code");
    if (preset && /^\d{6}$/.test(preset)) setCode(preset);
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  const passed = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  const strength =
    !password ? { score: 0, label: "", tone: "" }
    : password.length < 10 ? { score: 1, label: "Too short", tone: "bg-[#e4002e]" }
    : passed <= 2 ? { score: 1, label: "Weak", tone: "bg-[#e4002e]" }
    : passed === 3 && password.length >= 14 ? { score: 4, label: "Strong", tone: "bg-[#0f9d58]" }
    : { score: 3, label: "Good", tone: "bg-[#0f9d58]" };

  async function post(body: Record<string, unknown>) {
    const response = await fetch("/api/auth/reset-password/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) { setError("Enter all six digits from the email."); return; }
    setBusy(true);
    try {
      const { response, data } = await post({ action: "verify-code", email: email.trim(), code: digits });
      if (!response.ok) { setError(data.error || "That code is not valid or expired."); return; }
      setMfa(data.mfa);
      setStage("mfa");
      setFactor(data.mfa?.totpAvailable ? "totp" : "code");
      setStepUp("");
      setTotp("");
      setRecovery("");
      setResendIn(60);
      // Preview builds expose the step-up code to this browser only.
      fetch("/api/auth/reset-password/dev-code/")
        .then((result) => (result.ok ? result.json() : null))
        .then((payload: { code?: string } | null) => setPreviewCode(payload?.code ?? null))
        .catch(() => setPreviewCode(null));
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitMfa(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const payload: Record<string, string> = { action: "verify-mfa" };
    if (factor === "totp") {
      if (totp.replace(/\D/g, "").length !== 6) { setError("Enter the six-digit code from your authenticator app."); return; }
      payload.totp = totp.replace(/\D/g, "");
    } else if (factor === "recovery") {
      if (recovery.replace(/[^a-zA-Z0-9]/g, "").length < 8) { setError("Enter one of your saved backup codes."); return; }
      payload.recovery = recovery;
    } else {
      if (stepUp.replace(/\D/g, "").length !== 6) { setError("Enter the six-digit code we sent you."); return; }
      payload.code = stepUp.replace(/\D/g, "");
    }
    setBusy(true);
    try {
      const { response, data } = await post(payload);
      if (!response.ok) {
        if (data.code === "NO_TICKET") {
          setStage("code");
          setError("Your reset session expired. Enter the email code again.");
          return;
        }
        setError(data.error || "That code is not correct.");
        return;
      }
      setStage("password");
    } catch {
      setError("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendStepUp() {
    if (resendIn > 0 || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { response, data } = await post({ action: "resend-mfa" });
      if (!response.ok) { setError(data.error || "Could not send a new code."); return; }
      setResendIn(60);
      setStepUp("");
      setNotice(`A new code is on its way to ${data.sentTo}.`);
      codeField.current?.focus();
    } catch {
      setError("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) { setError("The two passwords do not match."); return; }
    if (passed < 3 || password.length < 10) { setError("Choose a password with 10+ characters, upper and lower case and a number."); return; }
    setBusy(true);
    try {
      const { response, data } = await post({ action: "set-password", newPassword: password });
      if (!response.ok) {
        if (data.code === "NO_TICKET" || data.code === "EXPIRED") {
          setStage("code");
          setError("Your reset session expired. Start again.");
          return;
        }
        setError(data.error || "Unable to update the password.");
        return;
      }
      setRevoked(typeof data.sessionsRevoked === "number" ? data.sessionsRevoked : null);
      setStage("done");
    } catch {
      setError("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const stepNumber = stage === "code" ? 1 : stage === "mfa" ? 2 : stage === "password" ? 3 : 3;

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-10">
      <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Account recovery</p>

      {stage !== "done" && (
        <ol className="mt-4 flex items-center gap-2" aria-label="Recovery progress">
          {["Email code", "Second factor", "New password"].map((label, index) => {
            const number = index + 1;
            const state = number < stepNumber ? "done" : number === stepNumber ? "current" : "todo";
            return (
              <li key={label} className="flex flex-1 items-center gap-2">
                <span
                  aria-current={state === "current" ? "step" : undefined}
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-extrabold ${
                    state === "done" ? "border-[#e4002e] bg-[#e4002e] text-white"
                    : state === "current" ? "border-[#e4002e] text-[#e4002e]"
                    : "border-[#c4c8cc] text-[#939699]"
                  }`}
                >
                  {state === "done" ? <Check className="h-3 w-3" /> : number}
                </span>
                <span className={`hidden text-[10px] font-bold uppercase tracking-[.12em] sm:block ${state === "current" ? "text-[#131315]" : "text-[#939699]"}`}>{label}</span>
                {index < 2 && <span className="mx-1 h-px flex-1 bg-[#e2e5e8]" />}
              </li>
            );
          })}
        </ol>
      )}

      <h1 className="mt-6 text-[32px] font-normal leading-[1.1] tracking-[-.035em]">
        {stage === "code" ? "Check your email." : stage === "mfa" ? "Confirm it is you." : stage === "password" ? "Choose a new password." : "You are back in."}
      </h1>

      {stage === "code" && (
        <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
          Enter the 6-digit code sent to <b>{email || "your email"}</b>. It expires 15 minutes after it was requested.
        </p>
      )}
      {stage === "mfa" && (
        <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
          {factor === "totp" && "Enter the current code from your authenticator app."}
          {factor === "recovery" && "Enter one of the backup codes you saved when you enabled two-factor."}
          {factor === "code" && <>We sent a code to <b>{mfa?.sentTo || "your email"}</b>. It is separate from the first one.</>}
        </p>
      )}
      {stage === "password" && (
        <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
          Setting a new password signs out every other session and forgets devices marked &ldquo;remember me&rdquo;.
        </p>
      )}

      {notice && <div role="status" className="mt-4 rounded-[4px] border border-[#cde7d4] bg-[#eef7f0] px-4 py-3 text-[12.5px] leading-5 text-[#16884a]">{notice}</div>}
      {error && (
        <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}

      {/* ------------------------------- stage 1 ------------------------------- */}
      {stage === "code" && (
        <form onSubmit={submitCode} noValidate className="mt-6">
          <label htmlFor="email" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Email address</label>
          <div className="relative mt-2">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
            <input
              id="email" type="email" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"
              className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
            />
          </div>

          <label htmlFor="code" className="mt-4 block text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">6-digit code</label>
          <input
            id="code" inputMode="numeric" autoComplete="one-time-code" value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className={`${inputClass} mt-2 text-center text-[20px] font-extrabold tracking-[0.5em]`}
          />

          <button
            type="submit" disabled={busy}
            className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Checking" : "Continue"}{!busy && <ArrowRight className="h-4 w-4" />}
          </button>
          <p className="mt-4 text-center text-[12.5px] text-[#54595e]">
            No code? <Link href="/forgot-password/" className="font-bold text-[#e4002e] underline">Send a new one</Link>
          </p>
        </form>
      )}

      {/* ------------------------------- stage 2 ------------------------------- */}
      {stage === "mfa" && (
        <form onSubmit={submitMfa} noValidate className="mt-6">
          {factor === "totp" && (
            <>
              <label htmlFor="totp" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Authenticator code</label>
              <input
                id="totp" inputMode="numeric" autoComplete="one-time-code" value={totp}
                onChange={(event) => setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className={`${inputClass} mt-2 text-center text-[20px] font-extrabold tracking-[0.5em]`}
              />
            </>
          )}
          {factor === "recovery" && (
            <>
              <label htmlFor="recovery" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Backup code</label>
              <div className="relative mt-2">
                <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
                <input
                  id="recovery" autoComplete="one-time-code" value={recovery}
                  onChange={(event) => setRecovery(event.target.value.toUpperCase().slice(0, 14))}
                  placeholder="XXXX-XXXX"
                  className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-4 font-mono text-[15px] tracking-[.14em] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
                />
              </div>
            </>
          )}
          {factor === "code" && (
            <>
              <label htmlFor="stepUp" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Emailed code</label>
              <input
                id="stepUp" ref={codeField} inputMode="numeric" autoComplete="one-time-code" value={stepUp}
                onChange={(event) => setStepUp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className={`${inputClass} mt-2 text-center text-[20px] font-extrabold tracking-[0.5em]`}
              />
              {previewCode && (
                <p className="mt-2 rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                  <strong className="font-bold">Preview environment:</strong> your code is{" "}
                  <span className="font-mono text-[13px] font-bold tracking-[.2em] text-[#131315]">{previewCode}</span>.{" "}
                  <button type="button" onClick={() => setStepUp(previewCode)} className="font-bold text-[#e4002e] underline">Use this code</button>
                </p>
              )}
              <button type="button" onClick={resendStepUp} disabled={resendIn > 0 || busy} className="mt-2 text-[12px] font-bold text-[#e4002e] underline disabled:text-[#939699] disabled:no-underline">
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Send a new code"}
              </button>
            </>
          )}

          <button
            type="submit" disabled={busy}
            className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Checking" : "Verify and continue"}{!busy && <ArrowRight className="h-4 w-4" />}
          </button>

          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-[#eef0f1] pt-4 text-[12px] font-bold">
            {mfa?.totpAvailable && factor !== "totp" && (
              <button type="button" onClick={() => { setFactor("totp"); setError(""); }} className="text-[#54595e] underline">Authenticator app</button>
            )}
            {factor !== "recovery" && (
              <button type="button" onClick={() => { setFactor("recovery"); setError(""); }} className="text-[#54595e] underline">Backup code</button>
            )}
            {factor !== "code" && (
              <button type="button" onClick={() => { setFactor("code"); setError(""); }} className="text-[#54595e] underline">Email me a code</button>
            )}
            <button type="button" onClick={() => { setStage("code"); setError(""); setNotice(""); }} className="ml-auto inline-flex items-center gap-1 text-[#54595e] underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Start again
            </button>
          </div>
        </form>
      )}

      {/* ------------------------------- stage 3 ------------------------------- */}
      {stage === "password" && (
        <form onSubmit={submitPassword} noValidate className="mt-6">
          <label htmlFor="password" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">New password</label>
          <div className="relative mt-2">
            <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
            <input
              id="password" type={show ? "text" : "password"} autoComplete="new-password"
              value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password"
              className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-12 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
            />
            <button
              type="button" onClick={() => setShow((value) => !value)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-1 top-1 grid h-[44px] w-[44px] place-items-center rounded-[3px] text-[#54595e] hover:bg-[#f4f5f6]"
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {password && (
            <div className="mt-2.5">
              <div className="flex gap-1">
                {[1, 2, 3, 4].map((segment) => (
                  <span key={segment} className={`h-1 flex-1 rounded-full ${strength.score >= segment ? strength.tone : "bg-[#eef0f1]"}`} />
                ))}
              </div>
              <p className="mt-1.5 text-[11px] font-bold uppercase tracking-wider text-[#54595e]">{strength.label}</p>
            </div>
          )}

          <ul className="mt-3 space-y-1.5">
            {PASSWORD_RULES.map((rule) => {
              const ok = rule.test(password);
              return (
                <li key={rule.label} className={`flex items-center gap-2 text-[11.5px] ${ok ? "text-[#16884a]" : "text-[#939699]"}`}>
                  <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${ok ? "bg-[#16884a]" : "border border-[#c4c8cc]"}`}>
                    {ok && <Check className="h-2.5 w-2.5 text-white" />}
                  </span>
                  {rule.label}
                </li>
              );
            })}
          </ul>

          <label htmlFor="confirm" className="mt-4 block text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Confirm new password</label>
          <div className="relative mt-2">
            <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
            <input
              id="confirm" type={show ? "text" : "password"} autoComplete="new-password"
              value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Repeat new password"
              className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
            />
          </div>

          <button
            type="submit" disabled={busy}
            className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Updating" : "Set new password"}{!busy && <ArrowRight className="h-4 w-4" />}
          </button>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-[#939699]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            We email you a confirmation. If it was not you, contact support immediately.
          </p>
        </form>
      )}

      {/* ------------------------------- done ------------------------------- */}
      {stage === "done" && (
        <div className="mt-6">
          <div role="status" className="rounded-[4px] border border-[#cde7d4] bg-[#eef7f0] px-4 py-4">
            <p className="flex items-center gap-2 text-[13px] font-bold text-[#16884a]"><CheckCircle2 size={17} /> Password updated</p>
            <p className="mt-1.5 text-[12.5px] leading-6 text-[#3c5a45]">
              Your password has been changed{revoked !== null ? ` and ${revoked} other session${revoked === 1 ? " was" : "s were"} signed out` : ""}. Every
              device marked &ldquo;remember me&rdquo; has been forgotten.
            </p>
          </div>
          <Link
            href={`/login/?email=${encodeURIComponent(email.trim())}&reset=1`}
            className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#131315] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-black"
          >
            Sign in with the new password <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      <p className="mt-7 text-center text-[13px] text-[#54595e]">
        Know your password? <Link href="/login/" className="font-bold text-[#e4002e] underline">Back to sign in</Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-[#131315] text-[#131315]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full bg-[#e4002e]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 h-[320px] w-[320px] rounded-full bg-[#e4002e]/15 blur-3xl" />
          <div className="relative text-white"><AxiLogo href="/" className="h-[26px] w-auto" /></div>
          <div className="relative text-white">
            <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-white/45">{"///"} Account recovery</p>
            <h2 className="mt-4 max-w-[480px] text-[40px] font-normal leading-[1.05] tracking-[-.04em] xl:text-[52px]">
              Three checks. One new password.
            </h2>
            <p className="mt-5 max-w-[420px] text-[14px] leading-7 text-white/55">
              The email code proves the address, the second factor proves it is you, and the reset signs out everything
              else — including any device someone else may be holding.
            </p>
            <ol className="mt-8 space-y-4 text-[12.5px] text-white/60">
              <li className="flex gap-3"><span className="font-extrabold text-[#f5c842]">01</span> A single-use code lands in your inbox, valid for 15 minutes.</li>
              <li className="flex gap-3"><span className="font-extrabold text-[#f5c842]">02</span> An authenticator, backup or step-up code confirms it is you.</li>
              <li className="flex gap-3"><span className="font-extrabold text-[#f5c842]">03</span> The new password revokes every session and trusted device.</li>
            </ol>
          </div>
          <p className="relative max-w-[420px] text-[11px] leading-5 text-white/30">
            Codes expire and work once. If a reset was not started by you, do not enter the code — contact support.
          </p>
        </section>

        <section className="flex min-h-screen flex-col bg-white">
          <div className="flex items-center justify-between px-6 py-5 lg:hidden">
            <span className="text-[#131315]"><AxiLogo href="/" className="h-[24px] w-auto" /></span>
            <Link href="/login/" className="text-[12px] font-bold text-[#e4002e]">Sign in</Link>
          </div>
          <ResetFlow />
        </section>
      </div>
    </main>
  );
}
