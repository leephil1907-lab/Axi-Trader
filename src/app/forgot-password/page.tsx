"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { AxiLogo } from "@/components/AxiLogo";

/**
 * Step 1 of account recovery: ask for the email.
 *
 * The response is deliberately identical whether or not an account exists, so
 * this page never becomes a way to test which addresses are registered. The copy
 * says so out loud, because "we sent a code" would otherwise be read as proof.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (response.status === 429) {
        setError("Too many reset requests from this connection. Try again in an hour.");
        return;
      }
      setSent(true);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#131315] text-[#131315]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* brand side */}
        <section className="relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
          <div aria-hidden className="pointer-events-none absolute -left-24 top-1/3 h-[420px] w-[420px] rounded-full bg-[#e4002e]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 h-[320px] w-[320px] rounded-full bg-[#e4002e]/15 blur-3xl" />
          <div className="relative text-white"><AxiLogo href="/" className="h-[26px] w-auto" /></div>
          <div className="relative text-white">
            <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-white/45">{"///"} Account recovery</p>
            <h1 className="mt-4 max-w-[480px] text-[40px] font-normal leading-[1.05] tracking-[-.04em] xl:text-[52px]">
              Locked out? Get back in, safely.
            </h1>
            <p className="mt-5 max-w-[420px] text-[14px] leading-7 text-white/55">
              A code by email proves the address. Your second factor proves it is you. The old password, and every
              session using it, stops working the moment you set a new one.
            </p>
            <ul className="mt-8 space-y-3 text-[12.5px] text-white/60">
              <li className="flex items-center gap-2.5"><Mail className="h-4 w-4 text-[#f5c842]" /> A single-use code, valid for 15 minutes</li>
              <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 text-[#f5c842]" /> Second factor required before the password changes</li>
              <li className="flex items-center gap-2.5"><KeyRound className="h-4 w-4 text-[#f5c842]" /> All other devices signed out afterwards</li>
            </ul>
          </div>
          <p className="relative max-w-[420px] text-[11px] leading-5 text-white/30">
            We never reveal whether an email has an account. If a reset code does not arrive in a few minutes, check
            spam, then contact support.
          </p>
        </section>

        {/* form side */}
        <section className="flex flex-col bg-white">
          <div className="flex items-center justify-between px-6 py-5 lg:hidden">
            <span className="text-[#131315]"><AxiLogo href="/" className="h-[24px] w-auto" /></span>
            <Link href="/login/" className="text-[12px] font-bold text-[#e4002e]">Sign in</Link>
          </div>

          <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-6 py-10">
            <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#e4002e]">Account recovery</p>
            <h2 className="mt-3 text-[32px] font-normal leading-[1.1] tracking-[-.035em]">Reset your password.</h2>

            {error && (
              <div role="alert" className="mt-5 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
              </div>
            )}

            {sent ? (
              <div className="mt-6">
                <div role="status" className="rounded-[4px] border border-[#cde7d4] bg-[#eef7f0] px-4 py-4">
                  <p className="flex items-center gap-2 text-[13px] font-bold text-[#16884a]"><CheckCircle2 size={17} /> Check your inbox</p>
                  <p className="mt-1.5 text-[12.5px] leading-6 text-[#3c5a45]">
                    If <b>{email.trim()}</b> belongs to an account, a 6-digit code is on its way. It expires in 15
                    minutes and works once.
                  </p>
                </div>
                <Link
                  href={`/reset-password/?email=${encodeURIComponent(email.trim())}`}
                  className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-[#b20024]"
                >
                  Enter the code <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="mt-4 text-[11.5px] leading-5 text-[#939699]">
                  Nothing after a few minutes? Check spam, or <button type="button" onClick={() => setSent(false)} className="font-bold text-[#54595e] underline">try another email</button>.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="mt-6">
                <label htmlFor="email" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Email address</label>
                <div className="relative mt-2">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
                  <input
                    id="email" type="email" autoComplete="email" inputMode="email" autoFocus
                    value={email} onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white pl-11 pr-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]"
                  />
                </div>

                <button
                  type="submit" disabled={loading}
                  className="mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] px-5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Sending" : "Send reset code"}{!loading && <ArrowRight className="h-4 w-4" />}
                </button>

                <ul className="mt-6 space-y-2 border-t border-[#eef0f1] pt-5 text-[11.5px] leading-5 text-[#54595e]">
                  <li className="flex gap-2"><span className="font-extrabold text-[#e4002e]">01</span> We email a single-use 6-digit code.</li>
                  <li className="flex gap-2"><span className="font-extrabold text-[#e4002e]">02</span> You confirm it is you with a second factor.</li>
                  <li className="flex gap-2"><span className="font-extrabold text-[#e4002e]">03</span> You choose a new password; every other session ends.</li>
                </ul>
              </form>
            )}

            <p className="mt-7 text-center text-[13px] text-[#54595e]">
              Remembered it? <Link href="/login/" className="font-bold text-[#e4002e] underline">Back to sign in</Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
