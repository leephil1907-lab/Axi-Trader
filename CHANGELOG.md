# Changelog

## 2026-12-11 — reference-aligned rebuild, real data only

Aligned the product with the axi.com reference structure and removed every place
where the app could present fabricated data or perform a pre-approved action.

### Removed fabricated / premade content
- **Invented copy traders.** The copy trading page shipped six fictional traders
  with made-up 30-day returns and win rates. Replaced with a provider gateway
  (`/api/copy-trading/`); without `COPY_TRADING_URL` the page states that copy
  trading is not connected and shows no strategies.
- **Non-existent promotion.** A "100% deposit bonus, up to $5,000, code BONUS100"
  banner was advertised on the homepage with no matching promotion in the
  database. Removed; promotions now render only from real, active DB records.
- **Hard-coded marketing figures.** "650+ instruments", "24/7", "29 ms", "20+
  liquidity providers" are gone. Instrument counts and asset classes now come
  from `/api/stats/`, measured from the live provider.
- **Fake authority claims.** No licence numbers, regulator names, phone numbers or
  guaranteed response times are asserted anywhere.

### Actions that are no longer pre-approved
- **Real server-side sessions.** Previously logout only cleared a cookie the
  client could not even remove, leaving the token valid. Sessions now have a
  `Session` row; logout revokes it and the token stops working immediately.
- **Database-backed authorisation.** Every route re-reads the user from
  PostgreSQL, so suspension or a role change takes effect at once. No route
  trusts a user id or role from the request body.
- **Real KYC uploads.** The old flow accepted a caller-supplied `fileUrl` (a
  data-url) and flipped the account to `pending` without storing a document.
  Uploads are now multipart, stored as bytes in PostgreSQL, and served only to
  the owner or an admin via `/api/user/kyc/[id]/`.
- **Withdrawal cap.** A withdrawal larger than the available balance was
  accepted (it only failed later, on approval). Requests are now validated
  against balance minus committed pending withdrawals.
- **Admin documents.** The admin console renders documents from the authenticated
  streaming route instead of a URL the client supplied.

### Trading
- Added a real execution gateway (`src/lib/broker.ts`) with HMAC-signed requests
  and a strict contract. A position is written only from a broker-confirmed fill.
- `/api/trades/` now accepts the documented payload and returns explicit
  `KYC_REQUIRED` / `EXECUTION_GATEWAY_NOT_CONFIGURED` / `BROKER_REJECTED` states.

### Data layer
- Fixed migrations: they referenced tables that did not exist, so
  `prisma migrate deploy` failed on an empty database. Added a baseline migration
  and guarded the Supabase-only grant revokes.
- New models: `Session`, `WatchlistItem`; `KycDocument` now stores bytes,
  MIME type, size, submission time and a retention deadline.
- Watchlist moved from `localStorage` to the account so it follows the user.

### Platform bugs fixed
- **CORS preflight rejected every same-origin JSON request** when the host did
  not equal `NEXT_PUBLIC_APP_URL` (preview URLs, custom domains). Same-host is now
  allowed; hostile origins are still refused.
- **TradingView charts could not load** — the CSP omitted TradingView's CDN, and
  `X-Frame-Options: DENY` blocked embedding.
- **`npm test` was broken** (`tests/**/*.test.mjs` does not expand in Node's test
  runner). Now `node --test tests/`, with 18 checks plus an HTTP smoke suite.

### Public site
- Shared `SiteChrome` (risk bar, Axi wordmark, mega-nav, full footer with risk
  warning) across all marketing pages.
- New pages: `/pricing/`, `/platforms/`, `/legal/`, `/about/`, `/contact/`.
- Homepage rebuilt section-by-section against the reference, including a live
  price strip and an instrument-coverage table driven by real provider data.
- MT4/MT5 WebTrader pages report the actual gateway configuration state instead
  of a dead end.
