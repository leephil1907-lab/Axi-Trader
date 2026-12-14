"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { AuthAlert, AuthDivider, AuthLabel, AuthPrimaryButton, AuthSecondaryButton, AuthShell, authInputClass } from "@/components/auth/AuthShell";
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

  const screenLabel = stage === "credentials" ? "Sign in" : "Verification";

  return (
    <AuthShell
      eyebrow={screenLabel}
      title={stage === "credentials" ? "Sign in to Axi" : "Confirm it is you"}
      subtitle={
        stage === "credentials" ? (
          <>
            New to Axi?{" "}
            <Link href="/register/" className="font-medium text-[#e4002e] hover:underline">
              Open an account
            </Link>
          </>
        ) : factor === "code" ? (
          <>We sent a 6-digit code to <strong className="font-medium text-[#131315]">{mfa?.sentTo || "your email"}</strong>.</>
        ) : factor === "totp" ? (
          "Enter the current code from your authenticator app."
        ) : (
          "Enter one of the backup codes you saved when you set up your authenticator."
        )
      }
      footer={
        <>
          By continuing you agree to the{" "}
          <Link href="/legal/" className="text-[#54595e] underline underline-offset-2 hover:text-[#131315]">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/legal/#risk" className="text-[#54595e] underline underline-offset-2 hover:text-[#131315]">
            risk disclosure
          </Link>
          .
        </>
      }
    >
      {stage === "credentials" ? (
        <div className="space-y-5">
          {notice ? <AuthAlert tone="success">{notice}</AuthAlert> : null}
          {error ? (
            <AuthAlert tone="error">
              {error}
              {error.toLowerCase().includes("locked") ? (
                <>
                  {" "}
                  You can{" "}
                  <Link href="/forgot-password/" className="font-semibold underline">
                    reset your password
                  </Link>{" "}
                  to regain access.
                </>
              ) : null}
            </AuthAlert>
          ) : null}

          <form onSubmit={submitCredentials} noValidate className="space-y-4">
            <div>
              <AuthLabel htmlFor="email">Email address</AuthLabel>
              <input
                id="email"
                ref={firstField}
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className={authInputClass}
              />
            </div>

            <div>
              <AuthLabel
                htmlFor="password"
                action={
                  <Link href="/forgot-password/" className="text-[12px] font-medium text-[#e4002e] hover:underline">
                    Forgot password?
                  </Link>
                }
              >
                Password
              </AuthLabel>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`${authInputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0.5 top-0.5 grid h-[44px] w-[44px] place-items-center rounded-[3px] text-[#939699] hover:text-[#131315]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label htmlFor="rememberDevice" className="flex cursor-pointer items-center gap-2.5 text-[12.5px] text-[#54595e]">
              <input
                id="rememberDevice"
                type="checkbox"
                checked={rememberDevice}
                onChange={(event) => setRememberDevice(event.target.checked)}
                className="h-4 w-4 rounded-[3px] accent-[#e4002e]"
              />
              Remember this device for 30 days
            </label>

            <AuthPrimaryButton disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
              {!busy ? <ArrowRight className="h-4 w-4" /> : null}
            </AuthPrimaryButton>
          </form>

          {googleReady ? (
            <>
              <AuthDivider />
              <a href="/api/auth/google/start/" className="block">
                <AuthSecondaryButton>
                  <GoogleGlyph />
                  Continue with Google
                </AuthSecondaryButton>
              </a>
            </>
          ) : null}

          <p className="pt-1 text-center text-[12px] text-[#54595e]">
            Open an account{" "}
            <Link href="/register/" className="font-medium text-[#e4002e] hover:underline">
              here
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => {
              setStage("credentials");
              setError("");
              setNotice("");
              setMfa(null);
            }}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#54595e] hover:text-[#131315]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Use a different account
          </button>

          {notice ? <AuthAlert tone="success">{notice}</AuthAlert> : null}
          {error ? (
            <AuthAlert tone="error">
              <span className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </span>
            </AuthAlert>
          ) : null}

          <form onSubmit={submitMfa} noValidate className="space-y-4">
            {factor === "code" ? (
              <input
                ref={codeField}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                aria-label="Six-digit code"
                className="h-[56px] w-full rounded-[4px] border border-[#d8dbde] bg-white text-center font-mono text-[24px] tracking-[.4em] text-[#131315] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
              />
            ) : null}
            {factor === "totp" ? (
              <input
                value={totp}
                onChange={(event) => setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                aria-label="Authenticator code"
                className="h-[56px] w-full rounded-[4px] border border-[#d8dbde] bg-white text-center font-mono text-[24px] tracking-[.4em] text-[#131315] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
              />
            ) : null}
            {factor === "recovery" ? (
              <div>
                <AuthLabel htmlFor="recovery">Backup code</AuthLabel>
                <input
                  id="recovery"
                  value={recovery}
                  onChange={(event) => setRecovery(event.target.value)}
                  autoComplete="one-time-code"
                  placeholder="xxxx-xxxx"
                  className={`${authInputClass} font-mono tracking-[.2em]`}
                />
              </div>
            ) : null}

            <label htmlFor="rememberDeviceMfa" className="flex cursor-pointer items-center gap-2.5 text-[12.5px] text-[#54595e]">
              <input
                id="rememberDeviceMfa"
                type="checkbox"
                checked={rememberDevice}
                onChange={(event) => setRememberDevice(event.target.checked)}
                className="h-4 w-4 rounded-[3px] accent-[#e4002e]"
              />
              Remember this device for 30 days
            </label>

            <AuthPrimaryButton disabled={busy}>
              {busy ? "Checking…" : "Verify and sign in"}
              {!busy ? <ArrowRight className="h-4 w-4" /> : null}
            </AuthPrimaryButton>
          </form>

          <div className="space-y-3 border-t border-[#eceef1] pt-4 text-[12.5px]">
            {factor === "code" ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={resend}
                  disabled={resendIn > 0 || busy}
                  className="font-medium text-[#e4002e] disabled:text-[#939699]"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                </button>
                {mfa?.smsAvailable ? (
                  <button type="button" onClick={useSms} disabled={busy} className="font-medium text-[#54595e] hover:text-[#131315]">
                    Send by SMS
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {factor !== "code" ? (
                <button type="button" onClick={() => { setFactor("code"); setError(""); }} className="font-medium text-[#e4002e]">
                  Use an emailed code
                </button>
              ) : null}
              {factor !== "totp" && mfa?.totpAvailable ? (
                <button type="button" onClick={() => { setFactor("totp"); setError(""); }} className="font-medium text-[#54595e] hover:text-[#131315]">
                  Authenticator app
                </button>
              ) : null}
              {factor !== "recovery" && mfa?.recoveryAvailable ? (
                <button type="button" onClick={() => { setFactor("recovery"); setError(""); }} className="font-medium text-[#54595e] hover:text-[#131315]">
                  Backup code
                </button>
              ) : null}
            </div>
            {previewCode && factor === "code" ? (
              <p className="rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                <strong className="font-semibold">Preview environment:</strong> your code is{" "}
                <span className="font-mono text-[13px] font-bold tracking-[.2em] text-[#131315]">{previewCode}</span>.{" "}
                <button type="button" onClick={() => setCode(previewCode)} className="font-semibold text-[#e4002e] underline">
                  Use this code
                </button>
              </p>
            ) : null}
            {mfa?.delivery === "log" && !previewCode ? (
              <p className="rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                <strong className="font-semibold">Preview environment:</strong> no email provider is configured, so the code appears
                in the server log.
              </p>
            ) : null}
          </div>
        </div>
      )}
    </AuthShell>
  );
}
