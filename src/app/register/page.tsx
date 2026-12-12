"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound, X } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { setClientUser } from "@/lib/client-auth";
import { AxiLogo } from "@/components/AxiLogo";
import { GoogleGlyph } from "@/components/GoogleGlyph";

/**
 * Account opening, built as the AXI reference's create-account card:
 * a white panel with the red ▸ marker and two-tone heading ("Create your" in
 * ink, "account in minutes" in red), a single country control and one Continue
 * button, beside a portrait image card with a 45° cut corner.
 *
 * The reference only exposes the first step publicly, so steps two onward keep
 * that same visual language rather than inventing a new one. The wizard stays a
 * real multi-step flow: nothing is sent until the final review is confirmed.
 */

const STEPS = ["Country", "Login", "Your details", "Experience", "Review"] as const;

type Form = {
  country: string;
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  phone: string;
  knowledge: string;
  terms: boolean;
  marketing: boolean;
};

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Form>({
    country: "", email: "", password: "", confirmPassword: "",
    firstName: "", lastName: "", phone: "", knowledge: "", terms: false, marketing: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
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

  const progress = useMemo(() => `${(step / STEPS.length) * 100}%`, [step]);

  function update<K extends keyof Form>(field: K, value: Form[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  function next() {
    setError("");
    if (step === 1) {
      if (!form.country) return setError("Select your country of residence to continue.");
    }
    if (step === 2) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Enter a valid email address.");
      if (form.password.length < 8) return setError("Your password must contain at least 8 characters.");
      if (!/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/[0-9]/.test(form.password) || !/[^A-Za-z0-9]/.test(form.password)) {
        return setError("Use uppercase, lowercase, a number and a symbol in your password.");
      }
      if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    }
    if (step === 3) {
      if (!form.firstName.trim() || !form.lastName.trim()) return setError("Enter your first and last name.");
      if (!form.phone.trim()) return setError("Enter your mobile number.");
    }
    if (step === 4 && !form.knowledge) return setError("Please answer the experience question before continuing.");
    setStep((current) => Math.min(STEPS.length, current + 1));
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    if (!form.terms) {
      setError("You must agree to the Terms and Conditions and Privacy Policy to continue.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
          country: form.country,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "We couldn't create your account. Please check your details and try again.");
        return;
      }
      setClientUser(data.user);
      router.replace("/dashboard/");
    } catch {
      setError("Unable to connect right now. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const fieldClass = "h-[52px] w-full rounded-[3px] border border-[#c4c8cc] bg-white px-4 text-[14px] outline-none transition focus:border-[#131315] focus:ring-1 focus:ring-[#131315]";

  return (
    <main className="min-h-screen bg-[#dfe5ec] text-[#131315]">
      <header className="bg-white">
        <div className="mx-auto flex h-[74px] max-w-[1320px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <AxiLogo href="/" className="h-[26px] w-auto" />
          <p className="text-[12.5px] font-medium text-[#54595e]">
            Already a client? <Link href="/login/" className="font-bold text-[#e4002e] underline">Log in here</Link>
          </p>
        </div>
      </header>

      <div className="px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-[880px]">
          {/* create-account card, matching the reference */}
          <div className="overflow-hidden rounded-[6px] shadow-[0_18px_60px_rgba(11,11,12,0.18)]">
            <div className="grid lg:grid-cols-[1fr_330px]">
              <section className="relative bg-white px-6 py-9 sm:px-10 sm:py-11 lg:px-12">
                {step > 1 && (
                  <button type="button" onClick={() => { setError(""); setStep((current) => current - 1); }} className="absolute left-4 top-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#54595e] hover:text-[#131315] sm:left-6" aria-label="Previous step">
                    <ArrowLeft className="h-3.5 w-3.5" /> Back
                  </button>
                )}

                <div className="mx-auto max-w-[400px]">
                  <div className="mb-8 flex gap-3">
                    <span className="mt-2 block h-0 w-0 shrink-0 border-b-[9px] border-l-[15px] border-b-transparent border-l-[#e4002e]" aria-hidden="true" />
                    <h1 className="text-[30px] font-normal leading-[1.12] tracking-[-0.02em] sm:text-[34px]">
                      <span className="block">Create your</span>
                      <span className="block text-[#e4002e]">account in minutes</span>
                    </h1>
                  </div>

                  <div className="mb-8 h-[3px] w-full bg-[#eef0f1]" aria-label={`Step ${step} of ${STEPS.length}`}>
                    <div className="h-full bg-[#e4002e] transition-all duration-300" style={{ width: progress }} />
                  </div>

                  {error && (
                    <div role="alert" className="mb-6 flex gap-3 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
                      <X className="mt-0.5 h-4 w-4 shrink-0" />{error}
                    </div>
                  )}

                  {step === 1 && (
                    <div className="space-y-4">
                      <div className="relative">
                        <select
                          id="country"
                          value={form.country}
                          onChange={(event) => update("country", event.target.value)}
                          className="h-[54px] w-full appearance-none rounded-[4px] border border-[#dfddd8] bg-[#f7f6f4] px-4 pr-11 text-[14px] font-medium text-[#131315] outline-none transition focus:border-[#131315] focus:bg-white"
                          aria-label="Country"
                        >
                          <option value="">Country</option>
                          {COUNTRIES.map((country) => <option key={country} value={country}>{country}</option>)}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#e4002e]" aria-hidden="true" />
                      </div>
                      <button
                        type="button"
                        onClick={next}
                        disabled={!form.country}
                        className="h-[54px] w-full rounded-[6px] bg-[#e4002e] text-[13px] font-semibold text-white transition hover:bg-[#b20024] disabled:bg-[#cfd3d6] disabled:text-white"
                      >
                        Continue
                      </button>
                      <p className="pt-2 text-[11.5px] text-[#939699]">Your capital is at risk.</p>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                        <input id="email" type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="Email address" className={`${fieldClass} pl-11`} />
                      </div>
                      <div className="relative">
                        <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                        <input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="Create a password" className={`${fieldClass} pl-11 pr-11`} />
                        <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#939699]">
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <input type={showPassword ? "text" : "password"} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => update("confirmPassword", event.target.value)} placeholder="Confirm password" className={fieldClass} aria-label="Confirm password" />
                      <p className="text-[11px] leading-5 text-[#939699]">At least 8 characters, including uppercase, lowercase, a number and a symbol.</p>
                      <button type="button" onClick={next} className="flex h-[54px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] text-[13px] font-semibold text-white transition hover:bg-[#b20024]">
                        Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="relative">
                          <UserRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                          <input autoComplete="given-name" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} placeholder="First name" className={`${fieldClass} pl-11`} aria-label="First name" />
                        </div>
                        <input autoComplete="family-name" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} placeholder="Last name" className={fieldClass} aria-label="Last name" />
                      </div>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" aria-hidden="true" />
                        <input type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="Mobile number" className={`${fieldClass} pl-11`} aria-label="Mobile number" />
                      </div>
                      <button type="button" onClick={next} className="flex h-[54px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] text-[13px] font-semibold text-white transition hover:bg-[#b20024]">
                        Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {step === 4 && (
                    <div className="space-y-3">
                      {["I am new to trading", "I have some trading experience", "I actively trade financial markets"].map((option) => (
                        <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-[4px] border px-4 py-4 text-[13.5px] font-medium transition ${form.knowledge === option ? "border-[#e4002e] bg-[#fff7f7]" : "border-[#dfddd8] hover:border-[#b7b9b9]"}`}>
                          <input type="radio" name="knowledge" value={option} checked={form.knowledge === option} onChange={(event) => update("knowledge", event.target.value)} className="accent-[#e4002e]" />
                          {option}
                        </label>
                      ))}
                      <button type="button" onClick={next} className="mt-2 flex h-[54px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] text-[13px] font-semibold text-white transition hover:bg-[#b20024]">
                        Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {step === 5 && (
                    <form onSubmit={submit} className="space-y-5">
                      <dl className="grid gap-3 rounded-[4px] border border-[#eef0f1] bg-[#f9f9f9] p-5 text-[13px] sm:grid-cols-2">
                        {([
                          ["Name", `${form.firstName} ${form.lastName}`],
                          ["Country", form.country],
                          ["Email", form.email],
                          ["Mobile", form.phone],
                        ] as const).map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-[14px] font-medium text-[#939699]">{label}</dt>
                            <dd className="mt-0.5 break-all font-semibold">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <label className="flex gap-3 text-[12.5px] leading-6">
                        <input type="checkbox" checked={form.terms} onChange={(event) => update("terms", event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#e4002e]" />
                        <span>I agree to the <Link href="/legal/#terms" className="font-semibold text-[#e4002e] underline">Terms and Conditions</Link> and acknowledge the <Link href="/legal/#privacy" className="font-semibold text-[#e4002e] underline">Privacy Policy</Link>.</span>
                      </label>
                      <label className="flex gap-3 text-[12.5px] leading-6">
                        <input type="checkbox" checked={form.marketing} onChange={(event) => update("marketing", event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#e4002e]" />
                        <span>Send me market analysis and product updates. <span className="text-[#939699]">Optional</span></span>
                      </label>
                      <button type="submit" disabled={loading} className="flex h-[54px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4002e] text-[13px] font-semibold text-white transition hover:bg-[#b20024] disabled:opacity-60">
                        {loading ? "Creating your account" : "Create account"}{!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </form>
                  )}

                  <div className="mt-7 border-t border-[#eef0f1] pt-6">
                    {googleReady === false ? (
                      <div className="rounded-[6px] border border-[#eef0f1] bg-[#f9f9f9] px-4 py-3 text-[12px] leading-5 text-[#54595e]">
                        Google sign-up is not configured on this deployment. It needs <code className="rounded bg-white px-1">GOOGLE_CLIENT_ID</code> and <code className="rounded bg-white px-1">GOOGLE_CLIENT_SECRET</code>. Continue with the form above.
                      </div>
                    ) : (
                      <a href="/api/auth/google/start/" className="flex h-[52px] w-full items-center justify-center gap-3 rounded-[4px] border border-[#c4c8cc] text-[13px] font-semibold transition hover:bg-[#f9f9f9]">
                        <GoogleGlyph /> Sign up with Google
                      </a>
                    )}
                    <p className="mt-4 text-[11.5px] leading-5 text-[#939699]">
                      Already a client? <Link href="/login/" className="font-bold text-[#e4002e] underline">Log in here</Link>
                    </p>
                  </div>

                  <p className="mt-5 text-[10.5px] leading-5 text-[#939699]">
                    Your capital is at risk. Over-the-counter derivatives are leveraged products and you may lose substantially more than your initial investment.
                  </p>
                </div>
              </section>

              {/* image card with the reference's 45° cut corner */}
              <aside className="relative hidden min-h-[520px] overflow-hidden bg-[#dee5ec] lg:block" style={{ clipPath: "polygon(0 0, calc(100% - 72px) 0, 100% 72px, 100% 100%, 0 100%)" }}>
                <img src="/media/axi/auth/signup-card.jpg" alt="" className="h-full w-full object-cover object-[50%_35%]" />
                <span className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090a0d]/25 to-transparent" aria-hidden="true" />
              </aside>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#54595e]">
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#0f9d58]" aria-hidden="true" /> Encrypted application · Step {step} of {STEPS.length}: {STEPS[step - 1]}</span>
            <Link href="/legal/#privacy" className="hover:text-[#131315]">How we handle your data</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
