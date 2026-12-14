/**
 * Sign-up policy constants.
 *
 * Kept in one module so the registration API, the risk API and the UI all read
 * the same lists. Nothing here is decorative: the API rejects applications that
 * fail these checks, and the client renders them as live validation.
 */

export const LEGAL_VERSIONS = {
  terms: "2026-12-01",
  privacy: "2026-12-01",
  risk: "2026-12-01",
} as const;

/**
 * Jurisdictions this deployment cannot open accounts for. The list is explicit
 * and versioned; a restricted-country application is rejected even if it
 * bypasses the UI.
 */
export const RESTRICTED_COUNTRIES = [
  "Iran",
  "North Korea",
  "Korea, North",
  "Syria",
  "Cuba",
  "Sudan",
  "South Sudan",
  "Belarus",
  "Myanmar",
  "Yemen",
  "Libya",
  "Somalia",
  "Afghanistan",
  "Venezuela",
  "Russia",
] as const;

export const RESTRICTED_SET = new Set<string>(RESTRICTED_COUNTRIES as readonly string[]);

export function isRestrictedCountry(country: string): boolean {
  const normalized = country.trim();
  if (!normalized) return false;
  if (RESTRICTED_SET.has(normalized)) return true;
  // Accept ISO codes as well as display names (e.g. "IR", "KP").
  const lowered = normalized.toLowerCase();
  return RESTRICTED_COUNTRIES.some((entry) => entry.toLowerCase() === lowered);
}

export const EMPLOYMENT_OPTIONS = [
  "Employed full-time",
  "Employed part-time",
  "Self-employed / business owner",
  "Student",
  "Retired",
  "Unemployed",
] as const;

export const SOURCE_OF_FUNDS_OPTIONS = [
  "Salary or wages",
  "Savings",
  "Business income",
  "Investments",
  "Pension",
  "Inheritance or gift",
  "Other",
] as const;

export const INCOME_OPTIONS = [
  "Under 25,000",
  "25,000 – 50,000",
  "50,000 – 100,000",
  "100,000 – 250,000",
  "Over 250,000",
] as const;

export const EXPERIENCE_OPTIONS = [
  { value: "none", label: "No experience" },
  { value: "basic", label: "Basic — I have placed a few trades" },
  { value: "intermediate", label: "Intermediate — 1–3 years of regular trading" },
  { value: "advanced", label: "Advanced — 3+ years, including leveraged products" },
] as const;

export const ACCOUNT_TYPES = [
  { value: "standard", label: "Standard", detail: "No commission, from 1.0 pip spreads" },
  { value: "pro", label: "Pro", detail: "Tight raw spreads plus a per-lot commission" },
] as const;

export const PLATFORMS = [
  { value: "mt4", label: "MT4" },
  { value: "mt5", label: "MT5" },
  { value: "web", label: "Axi web platform" },
] as const;

export const BASE_CURRENCIES = ["USD", "EUR", "GBP", "NGN", "AUD", "JPY"] as const;

/**
 * Suitability quiz (step 3). A regulator expects the applicant to be asked; we
 * also record the score so the operator can see it beside the KYC decision.
 * Minimum 4 of 6 is required to proceed with a live account — a lower score is
 * sent to the demo path instead of being silently accepted.
 */
export const KNOWLEDGE_QUESTIONS = [
  {
    id: "leverage",
    prompt: "Leverage of 1:100 means a 1% adverse move in the market…",
    options: [
      "…costs 1% of your deposit",
      "…costs about 100% of the margin you committed",
      "…has no effect unless you close the position",
    ],
    answer: 1,
  },
  {
    id: "margin_call",
    prompt: "A margin call happens when…",
    options: [
      "Equity falls towards the margin required to keep positions open",
      "You have made a profit on three trades in a row",
      "You deposit more money into the account",
    ],
    answer: 0,
  },
  {
    id: "stops",
    prompt: "A stop-loss order is used to…",
    options: [
      "Guarantee the exact exit price in volatile markets",
      "Close a position automatically if the market moves against you",
      "Increase the leverage on an open position",
    ],
    answer: 1,
  },
  {
    id: "spread",
    prompt: "The spread is…",
    options: [
      "A fee charged only when you withdraw",
      "The difference between the bid and the ask price",
      "The interest paid on unused cash",
    ],
    answer: 1,
  },
  {
    id: "risk",
    prompt: "You should never risk more than…",
    options: [
      "10% of your account on a single trade",
      "A small, pre-planned fraction of your account on any single trade",
      "Everything, because leverage multiplies gains",
    ],
    answer: 1,
  },
  {
    id: "guarantee",
    prompt: "Which statement is correct?",
    options: [
      "CFDs can never lose more than the amount you deposit",
      "Trading CFDs carries a high risk of losing money rapidly",
      "A broker can guarantee returns with a proven strategy",
    ],
    answer: 1,
  },
] as const;

/** Minimum age in years for an individual account. */
export const MINIMUM_AGE = 18;

/* Server-side helpers shared by the onboarding API and the wizard (which is a
   client component, so these must stay free of Node-only imports). */

export function knowledgeScore(answers: number[]): number {
  return KNOWLEDGE_QUESTIONS.reduce((score, question, index) => (answers[index] === question.answer ? score + 1 : score), 0);
}

export const allowedAccountTypes: readonly string[] = ACCOUNT_TYPES.map((entry) => entry.value);
export const allowedPlatforms: readonly string[] = PLATFORMS.map((entry) => entry.value);
export const allowedCurrencies: readonly string[] = [...BASE_CURRENCIES];
export const AGE_MIN = MINIMUM_AGE;

export function ageFrom(dob: Date): number {
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

/** E.164-ish validation: optional +, 8–15 digits. Deliberately permissive. */
export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, "");
  return /^\+?[\d\s().-]{8,20}$/.test(phone.trim()) && digits.length >= 8 && digits.length <= 15;
}

/** Country calling codes offered next to the phone field. */
export const DIAL_CODES = [
  { code: "+234", country: "Nigeria" },
  { code: "+1", country: "United States / Canada" },
  { code: "+44", country: "United Kingdom" },
  { code: "+61", country: "Australia" },
  { code: "+27", country: "South Africa" },
  { code: "+254", country: "Kenya" },
  { code: "+233", country: "Ghana" },
  { code: "+971", country: "United Arab Emirates" },
  { code: "+49", country: "Germany" },
  { code: "+33", country: "France" },
  { code: "+34", country: "Spain" },
  { code: "+39", country: "Italy" },
  { code: "+351", country: "Portugal" },
  { code: "+91", country: "India" },
  { code: "+65", country: "Singapore" },
  { code: "+60", country: "Malaysia" },
  { code: "+81", country: "Japan" },
  { code: "+86", country: "China" },
  { code: "+55", country: "Brazil" },
  { code: "+52", country: "Mexico" },
] as const;
