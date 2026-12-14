"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, Eye, EyeOff, Mail, Phone, Search,
  ShieldCheck, ShieldAlert, Sparkles, X,
} from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import {
  DIAL_CODES, EXPERIENCE_OPTIONS, LEGAL_VERSIONS, RESTRICTED_SET,
  isRestrictedCountry, isValidPhone,
} from "@/lib/onboarding";
import { setClientUser } from "@/lib/client-auth";
import { AxiLogo } from "@/components/AxiLogo";
import { GoogleGlyph } from "@/components/GoogleGlyph";

/**
 * Account opening — a real four-step wizard.
 *
 *   1  Create account   country → email / password / phone → consents
 *   2  Secure account   emailed one-time code (SMS or authenticator as alternates)
 *   3  Profile          identity, employment, funds, suitability quiz, account type
 *   4  Verification     upload an ID, or defer and verify from the portal
 *
 * Steps 3 and 4 continue in the signed-in wizard at /onboarding/ so the
 * applicant is inside the portal the moment their code is accepted — matching
 * Axi's flow, where onboarding continues after the account exists.
 *
 * Nothing here is decorative: every rule the UI shows (restricted country,
 * password strength, phone format, code expiry, resend timer) is also enforced
 * by the API on the other side.
 */

const STEP_LABELS = ["Create account", "Secure account", "Profile", "Verification"] as const;

type Issue = { field: string; message: string };

const PASSWORD_RULES = [
  { test: (value: string) => value.length >= 10, label: "10+ characters" },
  { test: (value: string) => /[a-z]/.test(value) && /[A-Z]/.test(value), label: "Upper and lower case" },
  { test: (value: string) => /[0-9]/.test(value), label: "A number" },
  { test: (value: string) => /[^A-Za-z0-9]/.test(value), label: "A symbol (recommended)" },
];

function strengthOf(password: string) {
  const passed = PASSWORD_RULES.filter((rule) => rule.test(password)).length;
  if (!password) return { score: 0, label: "", tone: "" };
  if (password.length < 10) return { score: 1, label: "Too short", tone: "bg-[#e4002e]" };
  if (passed <= 2) return { score: 1, label: "Weak", tone: "bg-[#e4002e]" };
  if (passed === 3) return { score: 2, label: "Fair", tone: "bg-[#c98a00]" };
  if (password.length >= 14) return { score: 4, label: "Strong", tone: "bg-[#0f9d58]" };
  return { score: 3, label: "Good", tone: "bg-[#0f9d58]" };
}

const fieldBase =
  "h-[52px] w-full rounded-[3px] border bg-white px-4 text-[14px] outline-none transition focus:ring-1";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 flex items-start gap-1.5 text-[12px] font-medium text-[#c0001f]">
      <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);

  // Step 1
  const [country, setCountry] = useState("");
  const [countryQuery, setCountryQuery] = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dialCode, setDialCode] = useState("+234");
  const [phone, setPhone] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);

  // Step 2
  const [mfa, setMfa] = useState<{ sentTo: string; smsTo: string | null; expiresInSeconds: number; resendAvailableInSeconds: number; delivery?: string } | null>(null);
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [codeAttemptsLeft, setCodeAttemptsLeft] = useState(3);
  const [showSms, setShowSms] = useState(false);
  const [smsTo, setSmsTo] = useState<string | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  // Shared
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [banner, setBanner] = useState("");
  const [googleReady, setGoogleReady] = useState<boolean | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  const strength = strengthOf(password);
  const restricted = country ? isRestrictedCountry(country) || RESTRICTED_SET.has(country) : false;

  function issueFor(field: string) {
    return issues.find((issue) => issue.field === field)?.message;
  }
  function addIssue(field: string, message: string) {
    setIssues((current) => [...current.filter((issue) => issue.field !== field), { field, message }]);
    // Move focus to the first invalid control so the error is not missed.
    requestAnimationFrame(() => {
      const element = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
      element?.focus();
      element?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }
  function clearIssue(field: string) {
    setIssues((current) => current.filter((issue) => issue.field !== field));
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/google/status/", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { configured: false }))
      .then((data: { configured?: boolean }) => { if (!cancelled) setGoogleReady(Boolean(data.configured)); })
      .catch(() => { if (!cancelled) setGoogleReady(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  useEffect(() => { if (step === 2) codeInput.current?.focus(); }, [step]);

  const filteredCountries = COUNTRIES.filter((entry) => entry.toLowerCase().includes(countryQuery.trim().toLowerCase()));
  const offeredCountries = filteredCountries.slice(0, 60);

  /* ------------------------------ step 1 ------------------------------ */
  function validateStep1(): boolean {
    setIssues([]);
    let ok = true;
    if (!country) { addIssue("country", "Select the country you live in — it decides your legal entity and products."); ok = false; }
    if (!email.trim()) { addIssue("email", "Enter your email address."); ok = false; }
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { addIssue("email", "That email address does not look complete."); ok = false; }
    if (!firstName.trim()) { addIssue("firstName", "Enter your first name."); ok = false; }
    if (!lastName.trim()) { addIssue("lastName", "Enter your last name."); ok = false; }
    if (password.length < 10) { addIssue("password", "Use at least 10 characters."); ok = false; }
    else if (strength.score < 2) { addIssue("password", "Add upper and lower case letters and a number."); ok = false; }
    if (confirmPassword !== password) { addIssue("confirmPassword", "The passwords do not match."); ok = false; }
    if (!phone.trim()) { addIssue("phone", "Enter your mobile number."); ok = false; }
    else if (!isValidPhone(`${dialCode}${phone}`)) { addIssue("phone", "Enter a valid mobile number for the country code."); ok = false; }
    if (!terms) { addIssue("terms", "Accept the Terms to continue."); ok = false; }
    if (!privacy) { addIssue("privacy", "Accept the Privacy Policy to continue."); ok = false; }
    return ok;
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    setBanner("");
    if (!validateStep1()) return;
    if (restricted) {
      setBanner("We cannot open accounts for residents of this country.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/register/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country, email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(),
          dialCode, phone: phone.trim(), marketing, acceptedTerms: terms, acceptedPrivacy: privacy,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.code === "EMAIL_TAKEN") {
          setBanner("An account with this email already exists. Sign in instead, or reset your password.");
        } else {
          setBanner(data.error || "We could not create your account. Check your details and try again.");
        }
        return;
      }
      setMfa(data.mfa);
      setSmsTo(data.mfa?.smsTo ?? null);
      // Preview builds with AUTH_PREVIEW_CODES=1 expose the code to this browser
      // only; in a real deployment the call 404s and nothing is shown.
      fetch("/api/auth/mfa/dev-code/")
        .then((response) => (response.ok ? response.json() : null))
        .then((payload: { code?: string } | null) => setPreviewCode(payload?.code ?? null))
        .catch(() => setPreviewCode(null));
      setResendIn(data.mfa?.resendAvailableInSeconds ?? 60);
      setCodeAttemptsLeft(3);
      setStep(2);
    } catch {
      setBanner("We could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------ step 2 ------------------------------ */
  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    setBanner("");
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) { addIssue("code", "Enter all six digits from the email."); return; }
    clearIssue("code");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/mfa/verify/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: digits }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const left = Math.max(0, codeAttemptsLeft - 1);
        setCodeAttemptsLeft(left);
        setBanner(
          data.code === "EXPIRED" ? "That code expired. Request a new one."
          : data.code === "TOO_MANY" ? "Too many wrong codes. Request a new one."
          : data.error || "That code is not correct.",
        );
        return;
      }
      setClientUser(data.user);
      router.replace(data.next || "/onboarding/");
    } catch {
      setBanner("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resendIn > 0 || busy) return;
    setBusy(true);
    setBanner("");
    try {
      const response = await fetch("/api/auth/mfa/resend/", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setBanner(data.error || "Could not send a new code."); return; }
      setMfa((current) => (current ? { ...current, sentTo: data.sentTo ?? current.sentTo } : current));
      setResendIn(60);
      setCode("");
      setBanner("A new code is on its way. The previous one no longer works.");
      codeInput.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  async function useSms() {
    setBusy(true);
    setBanner("");
    try {
      const response = await fetch("/api/auth/mfa/sms/", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setBanner(data.error || "Could not send an SMS."); return; }
      setSmsTo(data.sentTo);
      setShowSms(true);
      setResendIn(60);
      setCode("");
      setBanner(`Code sent by SMS to ${data.sentTo}.`);
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------ chrome ------------------------------ */
  const progress = step === 1 ? 25 : step === 2 ? 50 : step === 3 ? 75 : 100;

  return (
    <main className="min-h-screen bg-[#f4f5f6] text-[#131315]">
      <header className="bg-white">
        <div className="mx-auto flex h-[74px] max-w-[1320px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <AxiLogo href="/" className="h-[26px] w-auto" />
          <div className="flex items-center gap-3">
            <p className="hidden text-[12.5px] font-medium text-[#54595e] sm:block">
              Already a client?{" "}
              <Link href="/login/" className="font-bold text-[#e4002e] underline">Log in here</Link>
            </p>
            <Link href="/login/" className="rounded-[3px] border border-[#c4c8cc] px-3.5 py-2 text-[12px] font-bold text-[#131315] sm:hidden">Log in</Link>
          </div>
        </div>
        <div className="h-[3px] w-full bg-[#eef0f1]">
          <div className="h-full bg-[#e4002e] transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-12">
        {/* ------------------------------ form ------------------------------ */}
        <div>
          <ol className="mb-7 hidden list-none items-center gap-1 sm:flex" aria-label="Progress">
            {STEP_LABELS.map((label, index) => {
              const number = index + 1;
              const state = number < step ? "done" : number === step ? "current" : "todo";
              return (
                <li key={label} className="flex flex-1 items-center gap-1">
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
                  <span className={`hidden text-[10px] font-bold uppercase tracking-[.12em] md:block ${state === "current" ? "text-[#131315]" : "text-[#939699]"}`}>
                    {label}
                  </span>
                  {index < STEP_LABELS.length - 1 && <span className="mx-1 h-px flex-1 bg-[#e2e5e8]" />}
                </li>
              );
            })}
          </ol>
          <p className="mb-4 text-[11px] font-extrabold uppercase tracking-[.18em] text-[#e4002e] sm:hidden">
            Step {step} of 4 · {STEP_LABELS[step - 1]}
          </p>

          {banner && (
            <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[13px] font-medium leading-6 text-[#9f1722]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{banner}</span>
            </div>
          )}

          {/* ---------------- STEP 1 ---------------- */}
          {step === 1 && (
            <form onSubmit={createAccount} noValidate className="rounded-[6px] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.06)] sm:p-8">
              <h1 className="text-[30px] font-normal leading-[1.05] tracking-[-.035em] sm:text-[36px]">
                Create your <span className="text-[#e4002e]">account</span> in minutes.
              </h1>
              <p className="mt-3 text-[13.5px] leading-6 text-[#54595e]">
                Four short steps. You can finish identity verification later — funding stays locked until you do.
              </p>

              {/* country */}
              <div className="mt-7">
                <label htmlFor="country" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Country of residence</label>
                <div className="relative mt-2">
                  <button
                    type="button"
                    data-field="country"
                    aria-expanded={countryOpen}
                    aria-controls="country-list"
                    onClick={() => setCountryOpen((open) => !open)}
                    className={`${fieldBase} flex items-center justify-between text-left ${issueFor("country") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                  >
                    <span className={country ? "" : "text-[#939699]"}>{country || "Select where you live"}</span>
                    <ChevronDown className={`h-4 w-4 text-[#939699] transition ${countryOpen ? "rotate-180" : ""}`} />
                  </button>
                  {countryOpen && (
                    <div className="absolute z-20 mt-1 w-full rounded-[4px] border border-[#c4c8cc] bg-white shadow-lg">
                      <div className="relative border-b border-[#eef0f1] p-2">
                        <Search className="absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#939699]" />
                        <input
                          autoFocus
                          value={countryQuery}
                          onChange={(event) => setCountryQuery(event.target.value)}
                          placeholder="Search countries"
                          className="h-10 w-full rounded-[3px] border border-[#eef0f1] pl-8 pr-3 text-[13px] outline-none focus:border-[#131315]"
                        />
                      </div>
                      <ul id="country-list" role="listbox" className="max-h-[260px] overflow-auto p-1">
                        {offeredCountries.map((entry) => {
                          const blocked = isRestrictedCountry(entry) || RESTRICTED_SET.has(entry);
                          return (
                            <li key={entry}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={entry === country}
                                disabled={blocked}
                                onClick={() => {
                                  setCountry(entry);
                                  setCountryQuery("");
                                  setCountryOpen(false);
                                  clearIssue("country");
                                  if (blocked) setBanner(`We cannot open accounts for residents of ${entry}.`);
                                  else setBanner("");
                                }}
                                className={`flex w-full items-center justify-between rounded-[3px] px-3 py-2 text-left text-[13px] ${
                                  blocked ? "cursor-not-allowed text-[#b4b6b6]" : entry === country ? "bg-[#fdf0f2] font-bold text-[#e4002e]" : "hover:bg-[#f9f9f9]"
                                }`}
                              >
                                {entry}
                                {blocked && <span className="text-[9px] font-extrabold uppercase tracking-wider">Unavailable</span>}
                              </button>
                            </li>
                          );
                        })}
                        {offeredCountries.length === 0 && <li className="px-3 py-6 text-center text-[12px] text-[#939699]">No country matches “{countryQuery}”.</li>}
                      </ul>
                    </div>
                  )}
                </div>
                <FieldError message={issueFor("country")} />
                {restricted && (
                  <p className="mt-2 rounded-[4px] border border-[#f0dfb5] bg-[#fff9ed] px-3 py-2 text-[12px] leading-5 text-[#8a5b10]">
                    Accounts cannot be opened for residents of {country}. If you live elsewhere, change your country of residence.
                  </p>
                )}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="firstName" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">First name</label>
                  <input
                    id="firstName" data-field="firstName" autoComplete="given-name" value={firstName}
                    onChange={(event) => { setFirstName(event.target.value); clearIssue("firstName"); }}
                    className={`mt-2 ${fieldBase} ${issueFor("firstName") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                  />
                  <FieldError message={issueFor("firstName")} />
                </div>
                <div>
                  <label htmlFor="lastName" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Last name</label>
                  <input
                    id="lastName" data-field="lastName" autoComplete="family-name" value={lastName}
                    onChange={(event) => { setLastName(event.target.value); clearIssue("lastName"); }}
                    className={`mt-2 ${fieldBase} ${issueFor("lastName") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                  />
                  <FieldError message={issueFor("lastName")} />
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="email" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Email address</label>
                <div className="relative mt-2">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
                  <input
                    id="email" data-field="email" type="email" inputMode="email" autoComplete="email" value={email}
                    onChange={(event) => { setEmail(event.target.value); clearIssue("email"); }}
                    placeholder="you@example.com"
                    className={`${fieldBase} pl-10 ${issueFor("email") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                  />
                </div>
                <FieldError message={issueFor("email")} />
                <p className="mt-1.5 text-[11.5px] text-[#939699]">We send your sign-up code here.</p>
              </div>

              <div className="mt-5">
                <label htmlFor="password" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Password</label>
                <div className="relative mt-2">
                  <input
                    id="password" data-field="password" type={showPassword ? "text" : "password"} autoComplete="new-password"
                    value={password} onChange={(event) => { setPassword(event.target.value); clearIssue("password"); }}
                    className={`${fieldBase} pr-12 ${issueFor("password") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                  />
                  <button
                    type="button" onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1 grid h-[44px] w-[44px] place-items-center rounded-[3px] text-[#54595e] hover:bg-[#f4f5f6]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <FieldError message={issueFor("password")} />
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex h-1 flex-1 gap-1">
                    {[1, 2, 3, 4].map((segment) => (
                      <span key={segment} className={`h-full flex-1 rounded-full ${strength.score >= segment ? strength.tone : "bg-[#eef0f1]"}`} />
                    ))}
                  </div>
                  <span className="w-14 text-right text-[10.5px] font-bold uppercase tracking-wider text-[#54595e]">{strength.label}</span>
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                  {PASSWORD_RULES.map((rule) => {
                    const passed = rule.test(password);
                    return (
                      <li key={rule.label} className={`flex items-center gap-1.5 text-[11px] ${passed ? "text-[#0f7a44]" : "text-[#939699]"}`}>
                        <span className={`grid h-3.5 w-3.5 place-items-center rounded-full ${passed ? "bg-[#e6f4ec]" : "bg-[#f1f2f3]"}`}>
                          <Check className={`h-2.5 w-2.5 ${passed ? "opacity-100" : "opacity-0"}`} />
                        </span>
                        {rule.label}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-5">
                <label htmlFor="confirmPassword" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Confirm password</label>
                <input
                  id="confirmPassword" data-field="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password"
                  value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); clearIssue("confirmPassword"); }}
                  className={`mt-2 ${fieldBase} ${issueFor("confirmPassword") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                />
                <FieldError message={issueFor("confirmPassword")} />
              </div>

              <div className="mt-5">
                <label htmlFor="phone" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Mobile number</label>
                <div className="mt-2 flex gap-2">
                  <select
                    aria-label="Country calling code"
                    value={dialCode}
                    onChange={(event) => setDialCode(event.target.value)}
                    className="h-[52px] rounded-[3px] border border-[#c4c8cc] bg-white px-2 text-[13px] outline-none focus:border-[#131315]"
                  >
                    {DIAL_CODES.map((entry) => <option key={entry.code} value={entry.code}>{entry.code} {entry.country}</option>)}
                  </select>
                  <div className="relative flex-1">
                    <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#939699]" />
                    <input
                      id="phone" data-field="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone}
                      onChange={(event) => { setPhone(event.target.value); clearIssue("phone"); }}
                      placeholder="801 234 5678"
                      className={`${fieldBase} pl-10 ${issueFor("phone") ? "border-[#e4002e]" : "border-[#c4c8cc] focus:border-[#131315] focus:ring-[#131315]"}`}
                    />
                  </div>
                </div>
                <FieldError message={issueFor("phone")} />
              </div>

              <div className="mt-6 space-y-3 border-t border-[#eef0f1] pt-5">
                <label htmlFor="terms" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-5 text-[#242528]">
                  <input
                    id="terms" data-field="terms" type="checkbox" checked={terms}
                    onChange={(event) => { setTerms(event.target.checked); clearIssue("terms"); }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#e4002e]"
                  />
                  <span>
                    I agree to the <a href="/legal/#terms" target="_blank" rel="noreferrer" className="font-semibold text-[#e4002e] underline">Terms</a> and
                    the <a href="/legal/#risk" target="_blank" rel="noreferrer" className="font-semibold text-[#e4002e] underline">Risk Disclosure</a>.{" "}
                    <span className="text-[#939699]">(version {LEGAL_VERSIONS.terms})</span>
                  </span>
                </label>
                <FieldError message={issueFor("terms")} />
                <label htmlFor="privacy" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-5 text-[#242528]">
                  <input
                    id="privacy" data-field="privacy" type="checkbox" checked={privacy}
                    onChange={(event) => { setPrivacy(event.target.checked); clearIssue("privacy"); }}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#e4002e]"
                  />
                  <span>
                    I have read the <a href="/legal/#privacy" target="_blank" rel="noreferrer" className="font-semibold text-[#e4002e] underline">Privacy Policy</a> and consent to my data being processed as described.
                  </span>
                </label>
                <FieldError message={issueFor("privacy")} />
                <label htmlFor="marketing" className="flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-5 text-[#54595e]">
                  <input
                    id="marketing" type="checkbox" checked={marketing}
                    onChange={(event) => setMarketing(event.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#e4002e]"
                  />
                  <span>Send me market insights and product updates. <span className="text-[#939699]">Optional.</span></span>
                </label>
              </div>

              <button
                type="submit" disabled={busy || restricted}
                className="mt-6 flex h-[54px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[13px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {busy ? "Creating your account…" : "Create account"}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>

              {googleReady && (
                <>
                  <div className="my-5 flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#939699]">
                    <span className="h-px flex-1 bg-[#eef0f1]" /> or <span className="h-px flex-1 bg-[#eef0f1]" />
                  </div>
                  <a
                    href={`/api/auth/google/start/?redirect=${encodeURIComponent("/onboarding/")}`}
                    className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-[3px] border border-[#c4c8cc] text-[13px] font-bold text-[#131315] transition hover:border-[#131315]"
                  >
                    <GoogleGlyph /> Continue with Google
                  </a>
                </>
              )}

              <p className="mt-5 text-[11px] leading-5 text-[#939699]">
                By opening an account you confirm you are 18 or over and that the information you provide is accurate.
                Trading leveraged products carries a high risk of losing money rapidly and is not suitable for everyone.
                You should not trade money you cannot afford to lose.
              </p>
            </form>
          )}

          {/* ---------------- STEP 2 ---------------- */}
          {step === 2 && (
            <section className="rounded-[6px] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.06)] sm:p-8">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-[#fdf0f2] text-[#e4002e]"><ShieldCheck className="h-5 w-5" /></span>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">Step 2 of 4</p>
                  <h1 className="text-[26px] font-normal leading-tight tracking-[-.03em] sm:text-[30px]">Secure your account.</h1>
                </div>
              </div>
              <p className="mt-4 text-[13.5px] leading-6 text-[#54595e]">
                We sent a 6-digit code to <strong className="text-[#131315]">{mfa?.sentTo || "your email"}</strong>.
                Enter it to finish creating your account. It expires in 10 minutes.
              </p>

              <form onSubmit={verifyCode} noValidate className="mt-6">
                <label htmlFor="code" className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">Verification code</label>
                <input
                  id="code" ref={codeInput} data-field="code" value={code}
                  onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); clearIssue("code"); }}
                  inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000"
                  className="mt-2 h-[64px] w-full rounded-[3px] border border-[#c4c8cc] bg-white text-center font-mono text-[28px] tracking-[.5em] outline-none focus:border-[#131315]"
                />
                <FieldError message={issueFor("code")} />
                <p className="mt-2 text-[11.5px] text-[#939699]">
                  {codeAttemptsLeft > 0 ? `${codeAttemptsLeft} attempt${codeAttemptsLeft === 1 ? "" : "s"} remaining.` : "No attempts left — request a new code."}
                  {showSms && smsTo ? ` An SMS was sent to ${smsTo}.` : ""}
                </p>

                <button
                  type="submit" disabled={busy || code.replace(/\D/g, "").length !== 6}
                  className="mt-5 flex h-[54px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[13px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {busy ? "Checking…" : "Verify and continue"}
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f1] pt-5">
                <button
                  type="button" onClick={resend} disabled={resendIn > 0 || busy}
                  className="text-[12.5px] font-bold text-[#e4002e] disabled:text-[#939699]"
                >
                  {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
                </button>
                <button
                  type="button" onClick={useSms} disabled={busy || !mfa?.smsTo}
                  title={mfa?.smsTo ? undefined : "No mobile number on this application"}
                  className="text-[12.5px] font-bold text-[#54595e] disabled:text-[#b4b6b6]"
                >
                  Use another method (SMS)
                </button>
              </div>

              {previewCode && (
                <div className="mt-4 rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                  <strong className="font-bold">Preview environment:</strong> your code is{" "}
                  <span className="font-mono text-[13px] font-bold tracking-[.2em] text-[#131315]">{previewCode}</span>.{" "}
                  <button type="button" onClick={() => setCode(previewCode)} className="font-bold text-[#e4002e] underline">Use this code</button>
                </div>
              )}
              {mfa?.delivery === "log" && !previewCode && (
                <p className="mt-4 rounded-[4px] border border-[#e3e7ea] bg-[#f7f9fa] px-3 py-2.5 text-[11.5px] leading-5 text-[#54595e]">
                  <strong className="font-bold">Preview environment:</strong> no email provider is configured, so the code is written to the
                  server log instead of being emailed. In production this step sends a real email.
                </p>
              )}

              <button
                type="button"
                onClick={() => { setStep(1); setBanner(""); }}
                className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#54595e] hover:text-[#131315]"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to my details
              </button>
            </section>
          )}

          <p className="mt-6 text-[11px] leading-5 text-[#939699]">
            Steps 3 (profile and suitability) and 4 (identity verification) continue inside your account. You can defer
            verification and finish it later — deposits and withdrawals stay locked until your identity is approved.
          </p>
        </div>

        {/* ------------------------------ brand panel ------------------------------ */}
        <aside className="relative hidden overflow-hidden rounded-[6px] bg-[#131315] p-10 text-white lg:block">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#e4002e]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-[#e4002e]/10 blur-3xl" />
          <div className="relative flex h-full flex-col">
            <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-white/45">{"///"} Open an account</p>
            <h2 className="mt-4 max-w-[380px] text-[34px] font-normal leading-[1.08] tracking-[-.035em]">
              Trade the markets you already follow.
            </h2>

            <ul className="mt-10 space-y-6">
              {[
                { icon: Sparkles, title: "Spreads from 0.0 pips", body: "Transparent pricing with no hidden platform fee, shown before you confirm a trade." },
                { icon: ShieldCheck, title: "Two-factor from day one", body: "Every account is protected by a one-time code at sign-up, with authenticator and SMS as alternates." },
                { icon: ShieldAlert, title: "Fast, honest onboarding", body: "Finish in minutes. Verify your ID now or later — funding unlocks the moment it is approved." },
              ].map((benefit) => (
                <li key={benefit.title} className="flex gap-3.5">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><benefit.icon className="h-4 w-4 text-[#f5c842]" /></span>
                  <div>
                    <p className="text-[13.5px] font-bold">{benefit.title}</p>
                    <p className="mt-1 text-[12.5px] leading-5 text-white/55">{benefit.body}</p>
                  </div>
                </li>
              ))}
            </ul>

            <blockquote className="mt-10 border-l-2 border-[#e4002e] pl-4 text-[13px] leading-6 text-white/70">
              “Your capital is at risk. 74–89% of retail investor accounts lose money when trading CFDs.”
            </blockquote>

            <div className="mt-auto pt-10 text-[11px] leading-5 text-white/35">
              <p className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Passwords are hashed with bcrypt. Sessions live in httpOnly cookies.</p>
              <p className="mt-1">Operating entity, licensing and applicable jurisdiction are determined by the operator of this deployment. See Legal.</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
