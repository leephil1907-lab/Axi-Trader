"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, FileText, ShieldCheck,
  Sparkles, UploadCloud, UserRound,
} from "lucide-react";
import { AxiLogo } from "@/components/AxiLogo";
import { COUNTRIES, flagOf } from "@/lib/countries";
import {
  ACCOUNT_TYPES, BASE_CURRENCIES, EMPLOYMENT_OPTIONS, EXPERIENCE_OPTIONS,
  INCOME_OPTIONS, KNOWLEDGE_QUESTIONS, PLATFORMS, SOURCE_OF_FUNDS_OPTIONS,
} from "@/lib/onboarding";
import { apiFetch } from "@/lib/client-auth";

/**
 * Steps 3 and 4 of account opening, inside the portal.
 *
 * Step 3 collects the compliance profile and runs the suitability quiz; step 4
 * uploads an identity document or explicitly defers verification. Both call the
 * real APIs (/api/onboarding/, /api/user/kyc/, /api/onboarding/verify-later/)
 * and the page state is derived from the server's answers — reloading it, or
 * opening it on another device, resumes exactly where the applicant left off.
 */

type ProfilePayload = {
  status: string;
  step: number;
  kycStatus: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  phone: string | null;
  country: string | null;
  profile: null | {
    dateOfBirth: string | null; nationality: string | null; addressLine1: string | null;
    addressLine2: string | null; city: string | null; postcode: string | null;
    employmentStatus: string | null; sourceOfFunds: string | null; annualIncome: string | null;
    tradingExperience: string | null; knowledgeScore: number | null;
    accountType: string; platform: string; baseCurrency: string; completedAt: string | null;
  };
  documents: Array<{ id: string; type: string; status: string; fileName: string; submittedAt: string; rejectionReason?: string | null }>;
};

const ID_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "national_id", label: "National ID card" },
  { value: "driver_license", label: "Driver's licence" },
];

const MAX_BYTES = 5 * 1024 * 1024;
const inputClass = "h-[48px] w-full rounded-[3px] border border-[#c4c8cc] bg-white px-3.5 text-[13.5px] outline-none transition focus:border-[#131315]";
const labelClass = "text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]";

export default function OnboardingPage() {
  const router = useRouter();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<3 | 4>(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState<Record<string, string>>({});
  const [done, setDone] = useState<"complete" | "deferred" | null>(null);

  // step 3 form
  const [form, setForm] = useState({
    dateOfBirth: "", nationality: "", addressLine1: "", addressLine2: "",
    city: "", postcode: "", employmentStatus: "", sourceOfFunds: "", annualIncome: "",
    tradingExperience: "", accountType: "standard", platform: "mt5", baseCurrency: "USD",
  });
  const [answers, setAnswers] = useState<Array<number | null>>(KNOWLEDGE_QUESTIONS.map(() => null));

  // step 4
  const [idType, setIdType] = useState("passport");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/api/onboarding/");
      if (response.status === 401) { window.location.assign("/login/?redirect=/onboarding/"); return; }
      const payload = (await response.json()) as ProfilePayload;
      if (!response.ok) throw new Error("Unable to load your application.");
      setData(payload);
      if (payload.profile) {
        setForm((current) => ({
          ...current,
          dateOfBirth: payload.profile?.dateOfBirth || current.dateOfBirth,
          nationality: payload.profile?.nationality || payload.country || current.nationality,
          addressLine1: payload.profile?.addressLine1 || "", addressLine2: payload.profile?.addressLine2 || "",
          city: payload.profile?.city || "", postcode: payload.profile?.postcode || "",
          employmentStatus: payload.profile?.employmentStatus || "", sourceOfFunds: payload.profile?.sourceOfFunds || "",
          annualIncome: payload.profile?.annualIncome || "", tradingExperience: payload.profile?.tradingExperience || "",
          accountType: payload.profile?.accountType || "standard", platform: payload.profile?.platform || "mt5",
          baseCurrency: payload.profile?.baseCurrency || "USD",
        }));
      } else if (payload.country) {
        setForm((current) => ({ ...current, nationality: payload.country || "" }));
      }
      if (payload.profile?.completedAt || payload.status === "kyc_pending" || payload.status === "verification_deferred") setStep(4);
      else setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your application.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const answeredCount = answers.filter((answer) => answer !== null).length;
  const estimatedScore = useMemo(
    () => KNOWLEDGE_QUESTIONS.reduce((score, question, index) => (answers[index] === question.answer ? score + 1 : score), 0),
    [answers],
  );

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldError((current) => ({ ...current, [key]: "" }));
  }

  function validateStep3(): boolean {
    const next: Record<string, string> = {};
    if (!form.dateOfBirth) next.dateOfBirth = "Enter your date of birth.";
    else {
      const age = (Date.now() - new Date(`${form.dateOfBirth}T00:00:00Z`).getTime()) / (365.25 * 24 * 3600 * 1000);
      if (age < 18) next.dateOfBirth = "You must be at least 18.";
      if (age > 120) next.dateOfBirth = "Enter a valid date of birth.";
    }
    if (!form.nationality) next.nationality = "Select your nationality.";
    if (!form.addressLine1) next.addressLine1 = "Enter your street address.";
    if (!form.city) next.city = "Enter your city.";
    if (!form.employmentStatus) next.employmentStatus = "Select your employment status.";
    if (!form.sourceOfFunds) next.sourceOfFunds = "Select your main source of funds.";
    if (!form.annualIncome) next.annualIncome = "Select your income range.";
    if (!form.tradingExperience) next.tradingExperience = "Select your experience level.";
    if (answeredCount < KNOWLEDGE_QUESTIONS.length) next.answers = "Answer every suitability question.";
    setFieldError(next);
    const firstInvalid = Object.keys(next)[0];
    if (firstInvalid) {
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(`[data-field="${firstInvalid}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
    return Object.keys(next).length === 0;
  }

  async function saveProfile() {
    setError("");
    if (!validateStep3()) return;
    setBusy(true);
    try {
      const response = await apiFetch("/api/onboarding/", {
        method: "POST",
        body: JSON.stringify({ ...form, answers }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (payload.field) setFieldError({ [payload.field]: payload.error });
        else setError(payload.error || "Could not save your profile.");
        return;
      }
      setData((current) => (current ? { ...current, status: payload.status, step: 4, profile: { ...(current.profile as NonNullable<ProfilePayload["profile"]>), completedAt: new Date().toISOString(), knowledgeScore: payload.knowledgeScore } } : current));
      if (payload.suitability === "demo_recommended") {
        setError("");
      }
      setStep(4);
    } catch {
      setError("We could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function upload() {
    setError("");
    if (!file) { setError("Choose a file to upload."); return; }
    if (file.size > MAX_BYTES) { setError("That file is larger than 5 MB."); return; }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("type", idType);
      body.append("file", file);
      const response = await fetch("/api/user/kyc/", { method: "POST", body, credentials: "include" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) { setError(payload.error || "Upload failed. Try a clearer photo."); return; }
      setUploaded(true);
      setFile(null);
      await load();
    } finally {
      setUploading(false);
    }
  }

  async function verifyLater() {
    setError("");
    setBusy(true);
    try {
      const response = await apiFetch("/api/onboarding/verify-later/", { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) { setError(payload.error || "Could not save your choice."); return; }
      setDone("deferred");
    } finally {
      setBusy(false);
    }
  }

  function finish() {
    setDone("complete");
  }

  const pendingDoc = data?.documents.find((doc) => doc.status === "pending");

  if (loading) {
    // Real markup, not a spinner: this is what the server sends before hydration
    // and what a no-JS reader sees. It also names the step being resumed.
    return (
      <main className="min-h-screen bg-[#f4f5f6] px-4 py-16">
        <div className="mx-auto max-w-[560px] rounded-[6px] bg-white p-8 shadow-[0_1px_2px_rgba(16,24,40,.06)]">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#fdf0f2] text-[#e4002e]"><UserRound className="h-5 w-5" /></span>
          <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">Steps 3 and 4</p>
          <h1 className="mt-1 text-[28px] font-normal leading-tight tracking-[-.035em]">Finish setting up your account.</h1>
          <p className="mt-2 text-[13px] leading-6 text-[#54595e]">
            Tell us about you and verify your identity. You can defer verification and complete it later from the portal —
            deposits and withdrawals stay locked until your identity is approved.
          </p>
          <p className="mt-4 flex items-center gap-2 text-[12px] text-[#939699]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#e4002e]" /> Loading your application…
          </p>
        </div>
      </main>
    );
  }

  /* ------------------------------- success ------------------------------- */
  if (done) {
    return (
      <main className="min-h-screen bg-[#f4f5f6] px-4 py-14">
        <div className="mx-auto max-w-[560px] rounded-[6px] bg-white p-8 text-center shadow-[0_1px_2px_rgba(16,24,40,.06)]">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#e6f4ec] text-[#0f7a44]"><CheckCircle2 className="h-7 w-7" /></span>
          <h1 className="mt-5 text-[30px] font-normal leading-tight tracking-[-.035em]">You&rsquo;re set.</h1>
          <p className="mx-auto mt-3 max-w-[420px] text-[13.5px] leading-6 text-[#54595e]">
            {done === "complete"
              ? "Your profile is saved and your document is with the compliance team. Electronic checks usually finish in minutes; manual review is targeted within 1–2 business days."
              : "Your profile is saved. You can finish verification any time from Verify identity — deposits and withdrawals stay locked until your identity is approved."}
          </p>
          <div className="mt-7 grid gap-2 sm:grid-cols-3">
            <Link href="/deposit/" className="flex h-12 items-center justify-center rounded-[3px] bg-[#e4002e] text-[12px] font-extrabold uppercase tracking-[.1em] text-white hover:bg-[#c4002a]">Fund account</Link>
            <Link href="/trading/?demo=1" className="flex h-12 items-center justify-center rounded-[3px] border border-[#131315] bg-[#131315] text-[12px] font-extrabold uppercase tracking-[.1em] text-white hover:bg-black">Try demo</Link>
            <Link href="/trading/" className="flex h-12 items-center justify-center rounded-[3px] border border-[#c4c8cc] text-[12px] font-extrabold uppercase tracking-[.1em] text-[#131315] hover:border-[#131315]">Open platform</Link>
          </div>
          <p className="mt-4 text-[11px] leading-5 text-[#939699]">
            A welcome email with your sign-in details{data?.profile?.platform ? ` and the ${data.profile.platform.toUpperCase()} server name` : ""} has been sent to you.
            {" "}The demo tour uses live prices but places no orders.
          </p>
          <p className="mt-2 text-[11px] leading-5 text-[#939699]">
            <Link href="/dashboard/" className="font-bold text-[#54595e] underline">Go to the dashboard</Link> to see balances, positions and funding.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f5f6] text-[#131315]">
      <header className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1080px] items-center justify-between px-4 sm:px-6">
          <AxiLogo href="/dashboard/" className="h-[24px] w-auto" />
          <Link href="/dashboard/" className="text-[12px] font-semibold text-[#54595e] hover:text-[#131315]">Finish later</Link>
        </div>
        <div className="h-[3px] bg-[#eef0f1]"><div className="h-full bg-[#e4002e] transition-[width] duration-300" style={{ width: step === 3 ? "75%" : "100%" }} /></div>
      </header>

      <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-6">
        <ol className="mb-7 flex items-center gap-1" aria-label="Progress">
          {[1, 2, 3, 4].map((number) => (
            <li key={number} className="flex flex-1 items-center gap-2">
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[10px] font-extrabold ${number < step ? "border-[#e4002e] bg-[#e4002e] text-white" : number === step ? "border-[#e4002e] text-[#e4002e]" : "border-[#c4c8cc] text-[#939699]"}`}>
                {number < step ? <Check className="h-3 w-3" /> : number}
              </span>
              <span className={`hidden text-[10px] font-bold uppercase tracking-[.12em] sm:block ${number === step ? "text-[#131315]" : "text-[#939699]"}`}>
                {["Create account", "Secure account", "Profile", "Verification"][number - 1]}
              </span>
              {number < 4 && <span className="mx-1 h-px flex-1 bg-[#e2e5e8]" />}
            </li>
          ))}
        </ol>

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] font-medium leading-5 text-[#9f1722]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}

        {step === 3 && (
          <div className="rounded-[6px] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.06)] sm:p-8">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fdf0f2] text-[#e4002e]"><UserRound className="h-5 w-5" /></span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">Step 3 of 4</p>
                <h1 className="text-[26px] font-normal leading-tight tracking-[-.03em] sm:text-[30px]">Tell us about you.</h1>
                <p className="mt-1.5 text-[13px] leading-6 text-[#54595e]">Required by regulation before we can offer you a live account. It takes about two minutes.</p>
              </div>
            </div>

            <h2 className="mt-7 text-[12px] font-extrabold uppercase tracking-[.14em] text-[#131315]">Identity and address</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div data-field="dateOfBirth">
                <label htmlFor="dob" className={labelClass}>Date of birth</label>
                <input id="dob" type="date" value={form.dateOfBirth} onChange={(event) => set("dateOfBirth", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.dateOfBirth ? "border-[#e4002e]" : ""}`} />
                {fieldError.dateOfBirth && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.dateOfBirth}</p>}
              </div>
              <div data-field="nationality">
                <label htmlFor="nationality" className={labelClass}>Nationality</label>
                <select id="nationality" value={form.nationality} onChange={(event) => set("nationality", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.nationality ? "border-[#e4002e]" : ""}`}>
                  <option value="">Select nationality</option>
                  {COUNTRIES.map((entry) => (
                    <option key={entry.code} value={entry.name}>
                      {flagOf(entry.code)} {entry.name}
                    </option>
                  ))}
                </select>
                {fieldError.nationality && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.nationality}</p>}
              </div>
              <div className="sm:col-span-2" data-field="addressLine1">
                <label htmlFor="address1" className={labelClass}>Residential address</label>
                <input id="address1" value={form.addressLine1} onChange={(event) => set("addressLine1", event.target.value)} placeholder="Street address" className={`mt-2 ${inputClass} ${fieldError.addressLine1 ? "border-[#e4002e]" : ""}`} />
                {fieldError.addressLine1 && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.addressLine1}</p>}
                <input value={form.addressLine2} onChange={(event) => set("addressLine2", event.target.value)} placeholder="Apartment, suite (optional)" className={`mt-2 ${inputClass}`} />
              </div>
              <div data-field="city">
                <label htmlFor="city" className={labelClass}>City</label>
                <input id="city" value={form.city} onChange={(event) => set("city", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.city ? "border-[#e4002e]" : ""}`} />
                {fieldError.city && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.city}</p>}
              </div>
              <div>
                <label htmlFor="postcode" className={labelClass}>Postcode</label>
                <input id="postcode" value={form.postcode} onChange={(event) => set("postcode", event.target.value)} className={`mt-2 ${inputClass}`} />
              </div>
            </div>

            <h2 className="mt-8 text-[12px] font-extrabold uppercase tracking-[.14em] text-[#131315]">Financial profile</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div data-field="employmentStatus">
                <label htmlFor="employment" className={labelClass}>Employment</label>
                <select id="employment" value={form.employmentStatus} onChange={(event) => set("employmentStatus", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.employmentStatus ? "border-[#e4002e]" : ""}`}>
                  <option value="">Select</option>
                  {EMPLOYMENT_OPTIONS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
                {fieldError.employmentStatus && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.employmentStatus}</p>}
              </div>
              <div data-field="sourceOfFunds">
                <label htmlFor="funds" className={labelClass}>Source of funds</label>
                <select id="funds" value={form.sourceOfFunds} onChange={(event) => set("sourceOfFunds", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.sourceOfFunds ? "border-[#e4002e]" : ""}`}>
                  <option value="">Select</option>
                  {SOURCE_OF_FUNDS_OPTIONS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
                {fieldError.sourceOfFunds && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.sourceOfFunds}</p>}
              </div>
              <div data-field="annualIncome">
                <label htmlFor="income" className={labelClass}>Annual income</label>
                <select id="income" value={form.annualIncome} onChange={(event) => set("annualIncome", event.target.value)} className={`mt-2 ${inputClass} ${fieldError.annualIncome ? "border-[#e4002e]" : ""}`}>
                  <option value="">Select</option>
                  {INCOME_OPTIONS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
                {fieldError.annualIncome && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.annualIncome}</p>}
              </div>
            </div>

            <h2 className="mt-8 text-[12px] font-extrabold uppercase tracking-[.14em] text-[#131315]">Trading experience</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2" data-field="tradingExperience">
              {EXPERIENCE_OPTIONS.map((option) => (
                <label key={option.value} className={`flex cursor-pointer items-center gap-2.5 rounded-[4px] border px-3.5 py-3 text-[12.5px] ${form.tradingExperience === option.value ? "border-[#e4002e] bg-[#fdf7f8]" : "border-[#e2e5e8] hover:border-[#c4c8cc]"}`}>
                  <input type="radio" name="experience" value={option.value} checked={form.tradingExperience === option.value} onChange={() => set("tradingExperience", option.value)} className="h-4 w-4 accent-[#e4002e]" />
                  {option.label}
                </label>
              ))}
            </div>
            {fieldError.tradingExperience && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.tradingExperience}</p>}

            <div className="mt-8 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#131315]">Suitability check</h2>
                <p className="mt-1 text-[12px] text-[#54595e]">{answeredCount} of {KNOWLEDGE_QUESTIONS.length} answered · {estimatedScore} correct</p>
              </div>
              {answeredCount === KNOWLEDGE_QUESTIONS.length && (
                <span className={`rounded-full px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${estimatedScore >= 4 ? "bg-[#e6f4ec] text-[#0f7a44]" : "bg-[#fff9ed] text-[#8a5b10]"}`}>
                  {estimatedScore >= 4 ? "Suitable for a live account" : "Demo recommended"}
                </span>
              )}
            </div>
            <div className="mt-3 space-y-4" data-field="answers">
              {KNOWLEDGE_QUESTIONS.map((question, index) => (
                <fieldset key={question.id} className="rounded-[4px] border border-[#e2e5e8] p-4">
                  <legend className="px-1 text-[12.5px] font-semibold text-[#131315]">{index + 1}. {question.prompt}</legend>
                  <div className="mt-2 space-y-1.5">
                    {question.options.map((option, optionIndex) => (
                      <label key={option} className={`flex cursor-pointer items-center gap-2 rounded-[3px] px-2 py-1.5 text-[12.5px] ${answers[index] === optionIndex ? "bg-[#fdf7f8] text-[#131315]" : "text-[#54595e] hover:bg-[#f9f9f9]"}`}>
                        <input
                          type="radio" name={`q-${question.id}`} checked={answers[index] === optionIndex}
                          onChange={() => setAnswers((current) => current.map((value, position) => (position === index ? optionIndex : value)))}
                          className="h-3.5 w-3.5 accent-[#e4002e]"
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            {fieldError.answers && <p className="mt-1 text-[11.5px] text-[#c0001f]">{fieldError.answers}</p>}

            <h2 className="mt-8 text-[12px] font-extrabold uppercase tracking-[.14em] text-[#131315]">Account setup</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="accountType" className={labelClass}>Account type</label>
                <select id="accountType" value={form.accountType} onChange={(event) => set("accountType", event.target.value)} className={`mt-2 ${inputClass}`}>
                  {ACCOUNT_TYPES.map((entry) => <option key={entry.value} value={entry.value}>{entry.label} — {entry.detail}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="platform" className={labelClass}>Platform</label>
                <select id="platform" value={form.platform} onChange={(event) => set("platform", event.target.value)} className={`mt-2 ${inputClass}`}>
                  {PLATFORMS.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="currency" className={labelClass}>Base currency</label>
                <select id="currency" value={form.baseCurrency} onChange={(event) => set("baseCurrency", event.target.value)} className={`mt-2 ${inputClass}`}>
                  {BASE_CURRENCIES.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f1] pt-5">
              <Link href="/dashboard/" className="text-[12px] font-semibold text-[#54595e] hover:text-[#131315]">Skip for now — finish from the portal</Link>
              <button
                type="button" onClick={saveProfile} disabled={busy}
                className="flex h-[50px] items-center gap-2 rounded-[3px] bg-[#e4002e] px-7 text-[12.5px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:opacity-45"
              >
                {busy ? "Saving…" : "Save and continue"}{!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="rounded-[6px] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,.06)] sm:p-8">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fdf0f2] text-[#e4002e]"><ShieldCheck className="h-5 w-5" /></span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-[#e4002e]">Step 4 of 4</p>
                <h1 className="text-[26px] font-normal leading-tight tracking-[-.03em] sm:text-[30px]">Verify your identity.</h1>
                <p className="mt-1.5 text-[13px] leading-6 text-[#54595e]">
                  Upload a government-issued ID. Electronic checks usually complete in minutes; manual review is targeted within 1–2 business days.
                </p>
              </div>
            </div>

            {(pendingDoc || data?.kycStatus === "pending") && (
              <div className="mt-6 flex items-start gap-2.5 rounded-[4px] border border-[#f0dfb5] bg-[#fff9ed] px-4 py-3 text-[12.5px] leading-5 text-[#8a5b10]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>A document is already with our team. Most checks finish the same day; nothing else is needed from you while it is reviewed.</span>
              </div>
            )}
            {data?.kycStatus === "rejected" && (
              <div className="mt-6 flex items-start gap-2.5 rounded-[4px] border border-[#efc5c8] bg-[#fff5f5] px-4 py-3 text-[12.5px] leading-5 text-[#9f1722]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your last document was not accepted. Upload a clearer, in-date copy below.</span>
              </div>
            )}

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div>
                <label className={labelClass}>Document type</label>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {ID_TYPES.map((entry) => (
                    <label key={entry.value} className={`flex cursor-pointer items-center gap-2 rounded-[4px] border px-3 py-2.5 text-[12.5px] ${idType === entry.value ? "border-[#e4002e] bg-[#fdf7f8]" : "border-[#e2e5e8] hover:border-[#c4c8cc]"}`}>
                      <input type="radio" name="idType" checked={idType === entry.value} onChange={() => setIdType(entry.value)} className="h-3.5 w-3.5 accent-[#e4002e]" />
                      {entry.label}
                    </label>
                  ))}
                </div>

                <label
                  htmlFor="doc"
                  className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-[4px] border-2 border-dashed border-[#c4c8cc] bg-[#fafbfb] px-6 py-10 text-center transition hover:border-[#e4002e]"
                >
                  <UploadCloud className="h-7 w-7 text-[#939699]" />
                  <span className="mt-2 text-[13px] font-semibold text-[#131315]">{file ? file.name : "Choose a file or drop it here"}</span>
                  <span className="mt-1 text-[11.5px] text-[#939699]">JPG, PNG, WebP or PDF · up to 5 MB · all four corners visible, no glare</span>
                  <input id="doc" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
                </label>

                <button
                  type="button" onClick={upload} disabled={uploading || !file}
                  className="mt-4 flex h-[50px] w-full items-center justify-center gap-2 rounded-[3px] bg-[#e4002e] text-[12.5px] font-extrabold uppercase tracking-[.12em] text-white transition hover:bg-[#c4002a] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {uploading ? "Uploading…" : "Submit for review"}
                </button>
                {uploaded && <p className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-[#0f7a44]"><CheckCircle2 className="h-4 w-4" /> Received. Your status updates as soon as compliance decides.</p>}
              </div>

              <aside className="rounded-[4px] bg-[#f9f9f9] p-5">
                <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[#54595e]">What happens next</p>
                <ol className="mt-3 space-y-3 text-[12px] leading-5 text-[#54595e]">
                  <li className="flex gap-2"><span className="font-mono text-[#e4002e]">01</span> We check the document electronically and confirm it matches your profile.</li>
                  <li className="flex gap-2"><span className="font-mono text-[#e4002e]">02</span> Your status shows Pending, then Approved or More info needed.</li>
                  <li className="flex gap-2"><span className="font-mono text-[#e4002e]">03</span> Once approved, deposits, withdrawals and live trading unlock.</li>
                </ol>
                <div className="mt-4 border-t border-[#e2e5e8] pt-4 text-[11.5px] leading-5 text-[#939699]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#54595e]"><FileText className="h-3.5 w-3.5" /> Your document is encrypted at rest and only visible to you and the reviewer.</p>
                </div>
              </aside>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0f1] pt-5">
              <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#54595e] hover:text-[#131315]">
                <ArrowLeft className="h-3.5 w-3.5" /> Back to profile
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button" onClick={verifyLater} disabled={busy}
                  className="flex h-[50px] items-center rounded-[3px] border border-[#c4c8cc] px-5 text-[12px] font-extrabold uppercase tracking-[.1em] text-[#131315] transition hover:border-[#131315] disabled:opacity-45"
                >
                  Verify later
                </button>
                <button
                  type="button" onClick={finish}
                  className="flex h-[50px] items-center gap-2 rounded-[3px] bg-[#131315] px-6 text-[12px] font-extrabold uppercase tracking-[.1em] text-white transition hover:bg-[#2a2c2d]"
                >
                  Go to my account <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-[#939699]">
              Choosing <strong className="font-semibold text-[#54595e]">Verify later</strong> keeps your account open but locks funding until identity is approved.
              <Sparkles className="ml-1 inline h-3 w-3 text-[#e4002e]" /> You can upload documents at any time from Verify identity.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
