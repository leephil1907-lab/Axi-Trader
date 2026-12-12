"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { setClientUser } from "@/lib/client-auth";
import { AxiLogo } from "@/components/AxiLogo";
import { GoogleGlyph } from "@/components/GoogleGlyph";

/**
 * Client login, laid out to the AXI reference: a dark editorial panel carrying
 * the wordmark beside a plain white form column, flat controls, a red primary
 * button with a small radius, and a single quiet footer line.
 *
 * Google sign-in is a real redirect to our own authorization-code start route.
 * When Google is not configured the button is shown disabled with the reason,
 * so nothing pretends to be available.
 */

const OAUTH_ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in is not configured on this deployment. Sign in with your email and password.",
  google_cancelled: "Google sign-in was cancelled.",
  google_link_required: "That email already has a password account. Sign in with your password, then link Google from account security.",
  google_state: "The Google sign-in session expired. Please try again.",
  google_exchange: "Google sign-in could not be completed. Please try again.",
  google_profile: "Google did not return a verified profile. Please try again.",
  google_failed: "Google sign-in could not be completed. Please try again.",
  account_inactive: "This account is not active. Contact support.",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) setError(OAUTH_ERRORS[code] || "Sign-in could not be completed.");
    let cancelled = false;
    fetch("/api/auth/google/status/", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { configured: false }))
      .then((data: { configured?: boolean }) => {
        if (!cancelled) setGoogleReady(Boolean(data.configured));
      })
      .catch(() => {
        if (!cancelled) setGoogleReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to sign in. Check your details and try again.");
        return;
      }
      setClientUser(data.user);
      const requested = new URLSearchParams(window.location.search).get("redirect");
      const target = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/dashboard/";
      router.replace(target);
    } catch {
      setError("Unable to connect right now. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-white text-[#131315]">
      <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
        {/* editorial panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#090a0d] p-12 lg:flex xl:p-16">
          <div className="relative text-white"><AxiLogo href="/" className="h-[30px] w-auto" /></div>
          <div className="relative max-w-[520px] text-white">
            <span className="mb-6 block h-0 w-0 border-b-[8px] border-l-[13px] border-b-transparent border-l-[#e4002e]" aria-hidden="true" />
            <h1 className="text-[46px] font-light leading-[1.06] tracking-[-0.03em] xl:text-[58px]">
              Trade with<br />an edge.
            </h1>
            <p className="mt-6 max-w-[400px] text-[15px] leading-7 text-white/55">
              Access live markets, manage positions and funding, and keep your account secure — all from one client portal.
            </p>
          </div>
          <p className="relative text-[10.5px] leading-5 text-white/30">
            Over-the-counter derivatives are leveraged products that carry a high level of risk to your capital. Trading is not suitable for everyone.
          </p>
        </section>

        {/* form column */}
        <section className="flex min-h-screen flex-col bg-white">
          <header className="flex h-[74px] items-center justify-between border-b border-[#eef0f1] px-5 sm:px-8 lg:px-12">
            <div className="text-[#131315] lg:hidden"><AxiLogo href="/" className="h-[24px] w-auto" /></div>
            <span className="hidden lg:block" />
            <p className="text-[12.5px] font-medium text-[#54595e]">
              New to Axi? <Link href="/register/" className="font-bold text-[#e4002e] hover:underline">Open an account</Link>
            </p>
          </header>

          <div className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8 lg:px-12">
            <div className="w-full max-w-[430px]">
              <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#939699]">Client portal</p>
              <h2 className="mt-3 text-[34px] font-normal leading-tight tracking-[-0.02em]">Login</h2>
              <p className="mt-3 text-[13.5px] leading-6 text-[#54595e]">Sign in to continue to your trading account.</p>

              {error && (
                <div role="alert" className="mt-6 flex gap-3 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
                </div>
              )}

              <form onSubmit={submit} className="mt-7 space-y-4">
                <div>
                  <label htmlFor="email" className="mb-2 block text-[14px] font-medium text-[#54595e]">Email address</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                    <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]" />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="mb-2 block text-[14px] font-medium text-[#54595e]">Password</label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                    <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-11 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#939699]">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Link href="/forgot-password/" className="text-[12px] font-bold text-[#e4002e] hover:underline">Forgot password?</Link>
                </div>

                <button type="submit" disabled={loading} className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] text-[14px] font-medium text-white transition hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? "Signing in" : "Sign in"}{!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </form>

              <div className="my-7 flex items-center gap-4">
                <span className="h-px flex-1 bg-[#eef0f1]" />
                <span className="text-[10px] font-extrabold uppercase tracking-[.18em] text-[#939699]">or</span>
                <span className="h-px flex-1 bg-[#eef0f1]" />
              </div>

              {googleReady === false ? (
                <div className="rounded-[6px] border border-[#eef0f1] bg-[#f9f9f9] px-4 py-3 text-[12px] leading-5 text-[#54595e]">
                  Google sign-in is not configured on this deployment. It needs <code className="rounded bg-white px-1">GOOGLE_CLIENT_ID</code> and <code className="rounded bg-white px-1">GOOGLE_CLIENT_SECRET</code>. Use your email and password, or contact support.
                </div>
              ) : (
                <a href="/api/auth/google/start/" className="flex h-[52px] w-full items-center justify-center gap-3 rounded-[3px] border border-[#c4c8cc] bg-white text-[13px] font-semibold text-[#131315] transition hover:bg-[#f9f9f9]">
                  <GoogleGlyph /> Continue with Google
                </a>
              )}

              <div className="mt-8 border-t border-[#eef0f1] pt-6 text-center text-[13px] text-[#54595e]">
                Don&apos;t have an account?{" "}<Link href="/register/" className="font-bold text-[#e4002e] hover:underline">Open an account</Link>
              </div>
              <p className="mt-8 text-center text-[10.5px] leading-5 text-[#939699]">
                Over-the-counter derivatives are leveraged products and carry a high level of risk. Make sure you understand the risks before trading.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
