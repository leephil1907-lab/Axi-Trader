# Production standard — conformance audit

**Standard:** real, production-connected functionality only. No simulated execution, no demo
accounts, no synthetic prices, no fabricated confirmations, no pre-approved actions. Where a
credential is missing the feature stays dark and says what it needs.

**Audited:** 2026-12-11 against `cc11047` + the changes in this pass.

Legend: **PASS** = meets the standard now · **FIXED** = did not meet it, corrected in this pass ·
**GATED** = correctly unavailable, reports what is required · **MISSING** = genuine gap.

---

## 1. Trading

| Requirement | State | Evidence |
|---|---|---|
| Genuine broker-connected execution | **GATED** | `src/lib/broker.ts` is the only path to a fill. Requires `BROKER_EXECUTION_URL` + `BROKER_API_KEY` + `BROKER_API_SECRET`; unsigned or unconfigured calls fail closed with `EXECUTION_GATEWAY_NOT_CONFIGURED`. |
| No simulated execution | **PASS** | No local fill logic exists. `Trade` rows are written only from a broker `OrderFill` response. |
| No demo accounts | **PASS** | No demo account type in the schema or UI. |
| Persistent order records | **PASS** | `Trade` rows in Postgres, written only on a confirmed fill. |
| **Orders gated on instrument being open** | **FIXED** | Previously an order could be submitted outside the instrument's session. `src/lib/market-sessions.ts` + a gate in `/api/trades` now reject with `MARKET_CLOSED` and the next open time. |

## 2. Market data

| Requirement | State | Evidence |
|---|---|---|
| Verified feeds with timestamps | **PASS** | Every quote carries the provider's own `regularMarketTime`; `/api/markets` returns `live`, `stale`, `freshCount`, `latestQuoteAt`. |
| **Bid/ask prices** | **FIXED** | The Yahoo feed sends **no bid/ask at all** — only `regularMarketPrice`. The trading ticket was labelling that single mid as "Bid (indicative)" *and* "Ask (indicative)", which is a substitute, not a feed. Bid/ask now render only when the provider actually sends them; otherwise the field reads "Not provided by feed" and the mid is shown once, correctly named. |
| No synthetic spreads | **FIXED** | We never derive bid/ask from a mid. `MARKET_DATA_URL` (a feed that sends real bid/ask) is the documented route to enable true two-sided pricing. |

## 3. Market sessions

| Requirement | State | Evidence |
|---|---|---|
| Actual instrument schedules | **FIXED** | `src/lib/market-sessions.ts`: per-class sessions (FX Sun 22:00 – Fri 22:00 UTC, metals, energy, indices, shares, crypto 24×7), computed from real UTC windows rather than strings. |
| Holidays | **FIXED** | Explicit holiday table; a closure returns the holiday name, not a generic "closed". Each entry needs operator confirmation — see the note in the file. |
| **Daylight-saving adjustments** | **FIXED** | Sessions are computed in the **exchange's** timezone, not fixed UTC offsets, so US indices and UK/EU instruments shift correctly at DST boundaries. This is the part a naive UTC-offset table always gets wrong. |

## 4. Funding

| Requirement | State | Evidence |
|---|---|---|
| Real payment-provider integration | **PASS** | Stripe Checkout, server-side session creation. |
| Server-verified payment confirmation | **PASS** | `/api/payments/stripe/webhook` verifies the `stripe-signature` HMAC with `STRIPE_WEBHOOK_SECRET` before trusting any event. A confirmed payment marks the transaction `paid` — it **does not** credit the balance. |
| No fabricated confirmations | **PASS** | The deposit page's success banner says Stripe confirmed the payment and that balance follows *review*; it never claims funds landed. |
| Auditable balance changes | **PASS** | Credit flows through `completeTransaction` with a row lock, `BalanceLedger` entry and audit log. Repeat approvals are rejected (`TRANSACTION_ALREADY_REVIEWED`). |

## 5. Withdrawals

| Requirement | State | Evidence |
|---|---|---|
| Balance validation | **PASS** | `available = balance − Σ(pending|paid)`, computed server-side at submission; over-withdrawal returns 409. |
| Explicit authorization on approval | **PASS** | Admin-only route, live admin session required (`getAdminUser`), audit-logged. |
| **Actual payment processing (outbound payout)** | **MISSING** | Approval currently debits the ledger and marks the transaction paid; **no payout is transmitted to any provider**. There is no Stripe Connect / bank-transfer / crypto-disbursement integration. Until one is configured, approving a withdrawal records an accounting event, not a payment. **This is the largest genuine gap in the build.** |

## 6. Backend

| Requirement | State | Evidence |
|---|---|---|
| Persistent PostgreSQL records | **PASS** | Prisma + 5 migrations. No file-backed store, no runtime DDL. |
| Server-side validation | **PASS** | Amount precision, currency shape, method existence, promotion eligibility and destination are all validated server-side. |
| Auditable transactions | **PASS** | `BalanceLedger` + `AuditLog` on every funding, credit and admin action. |

## 7. Admin

| Requirement | State | Evidence |
|---|---|---|
| Explicit authorization for every privileged action | **PASS** | Every mutating admin route resolves a live admin session; a stale JWT with `role: "admin"` is not sufficient. Rate-limited and audit-logged. |

## 8. Sample data

| Requirement | State | Evidence |
|---|---|---|
| No premade accounts, trades, positions or funding records | **PASS** | The fixture script that created a funded admin account was deleted in `66cb682`. Nothing seeds balances, positions or transactions. |
| No pre-approved actions | **PASS** | KYC starts `NOT_STARTED`; funding starts `pending`; withdrawals start `pending`. Nothing is auto-approved. |

---

## What is unavailable, and what it would take

Per the standard, these stay dark rather than simulated:

| Feature | Blocked on | Where it reports |
|---|---|---|
| Order execution | `BROKER_EXECUTION_URL`, `BROKER_API_KEY`, `BROKER_API_SECRET` (MT5 manager or equivalent gateway) | Order ticket banner; `/api/trades` 409 `EXECUTION_NOT_CONFIGURED` |
| True bid/ask pricing | `MARKET_DATA_URL` pointing at a two-sided feed | Trading ticket field reads "Not provided by feed" |
| Outbound withdrawals | A payout provider (Stripe Connect, bank API, or crypto disbursement) | Not yet surfaced — see gap 5 |
| Card funding | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and a method with `stripeEnabled` | Admin funding screen; `/api/payments/stripe/*` 503 |
| Email | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | `sendEmail` logs and returns `false` |

---

## Verification

`npx tsc --noEmit` · `npm run build` · `npm test` · `node tests/smoke.mjs` — results recorded at
the end of this pass. New regression tests assert the bid/ask and market-session behaviour so
neither can silently regress.
