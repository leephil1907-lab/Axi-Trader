# Axi Trader Platform

Multi-asset trading client portal: Next.js 14 (App Router), PostgreSQL + Prisma, Tailwind.

The guiding rule in this codebase is **no fabricated data and no pre-approved actions**.
Every price, balance, position and verification state comes from a real upstream
(market data provider, broker gateway) or the database. Where something is not
configured, the UI says so instead of showing a placeholder.

---

## Quick start (local)

```bash
npm install
cp .env.example .env          # fill DATABASE_URL / DIRECT_URL / JWT_SECRET
npx prisma migrate deploy     # applies the full schema to an empty database
npm run dev                   # http://localhost:3000
```

`npm run dev` needs PostgreSQL. Any Postgres 13+ works; a local Docker instance is
fine:

```bash
docker run --rm -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
# then in .env:
# DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/axi?schema=public"
# DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:5432/axi?schema=public"
```

### Seed an operator account

There is deliberately no default admin account or seeded demo data. Create the
first operator yourself, then give it the `admin` role:

```bash
# 1. register normally through /register/
# 2. promote that account
psql "$DIRECT_URL" -c 'UPDATE "User" SET role = '"'"'admin'"'"' WHERE email = '"'"'you@example.com'"'"';'
```

Funding methods, promotions and instruments are configured by an admin in
`/admin/funding/`. Until a method is enabled, users see an honest empty state.

---

## Tests

```bash
npm test                        # 18 static/contract checks (no server needed)
npm run build                   # production build
npm run smoke                   # end-to-end HTTP checks against a running server
# BASE_URL=http://127.0.0.1:3000 node tests/smoke.mjs
```

The smoke suite exercises registration, session revocation, authorization
boundaries (including a forged JWT), watchlist persistence, funding rules and
trading gates against the real HTTP surface.

---

## What is real vs. what must be configured

| Area | Behaviour without configuration |
| --- | --- |
| Market prices | `/api/markets/` returns **503** and `live:false`. No sample prices are ever served. Built-in provider is Yahoo Finance; `MARKET_DATA_URL` overrides it. |
| Trading | `/api/trades/` returns **503 `EXECUTION_GATEWAY_NOT_CONFIGURED`**. No fills are simulated. |
| Copy trading | `/api/copy-trading/` returns `configured:false`; the page shows no strategies. |
| Funding | Users see an empty state until an admin enables a method. Requests land as `pending`. |
| KYC | Uploads are real files stored in PostgreSQL; accounts stay `pending` until an admin decides. |
| Email | Skipped with a server log line when `RESEND_API_KEY` is unset. |
| Card payments | Not offered unless `STRIPE_SECRET_KEY` + a `stripeEnabled` method exist. |

### Broker execution contract

Trade execution points at `BROKER_EXECUTION_URL` and signs each request
(HMAC-SHA256 over the JSON body, `x-api-key` + `x-signature`).

```
POST {BROKER_EXECUTION_URL}/orders
{ "accountLogin", "symbol", "side", "volume", "stopLoss", "takeProfit", "clientOrderId" }

→ 200 { "orderId", "status": "filled", "filledPrice", "filledVolume", "executedAt" }
```

A `Trade` row is created **only** from a confirmed fill. Anything else returns
`BROKER_REJECTED` / `BROKER_UNAVAILABLE` and no position is written.

### Copy trading contract

```
GET {COPY_TRADING_URL}/strategies   (header x-api-key)
→ [ { "id", "name", "returnPercent", "riskScore", "followers" } ]
```

---

## Architecture

```
src/app/(public)          Home, Markets, Pricing, Platforms, Copy trading, Legal, About, Contact
src/app/dashboard         Signed-in workspace (Home / Markets / Trade / Positions / Wallet)
src/app/api/*             Route handlers — all authorise via src/lib/session-user.ts
src/lib/session.ts        Server-side revocable sessions (SHA-256 token digests)
src/lib/session-user.ts   The single authorization entry point for every route
src/lib/broker.ts         Fails-closed execution gateway
src/lib/market-provider.ts Live quotes with short cache, fail-closed on outage
prisma/migrations         Baseline + hardening; applies cleanly to an empty database
```

### Security model

- **Sessions are server-side and revocable.** Login stores a SHA-256 digest of the
  JWT; logout marks the session revoked, so the token stops working immediately.
  The client never keeps a token in `localStorage`; auth rides an httpOnly cookie.
- **Authorisation is re-read from PostgreSQL on every request.** A suspended
  account or changed role loses access even with a valid token. No route trusts a
  user id or role from the request body.
- **Money movement is transactional and idempotent.** `completeTransaction` takes a
  row lock (`SELECT … FOR UPDATE`), re-reads state inside the transaction, and is a
  no-op on a second approval.
- **Withdrawals are capped** by balance minus amounts already committed to pending
  withdrawals.
- **Admin surface** is `noindex`, requires an active admin session, is rate limited
  and writes an append-only audit record with actor/IP/request id.
- **CORS** allows same-host and explicitly configured origins only
  (`APP_ALLOWED_ORIGINS`); cross-site preflights are rejected.

---

## Environment

See `.env.example`. Required for a working deployment:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | pooled Postgres URL for runtime |
| `DIRECT_URL` | direct Postgres URL for migrations |
| `JWT_SECRET` | ≥32 chars; verification fails closed without it |
| `NEXT_PUBLIC_APP_URL` | canonical origin (links, Stripe return URLs) |
| `APP_ALLOWED_ORIGINS` | optional comma-separated extra CORS origins |
| `MARKET_DATA_URL` | optional custom market data endpoint |
| `BROKER_EXECUTION_URL`, `BROKER_API_KEY`, `BROKER_API_SECRET` | enables trading |
| `MT_SERVER_NAME` | platform server printed in the welcome email (omitted when blank) |
| `COPY_TRADING_URL`, `COPY_TRADING_API_KEY` | enables copy trading |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | transactional email |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | card funding |
| `GROQ_API_KEY` | chat assistant (falls back to "not configured") |

---

## Deployment

```bash
npx prisma migrate deploy      # before starting the app
npm run build
npm run start                  # or the .next/standalone server
```

`output: "standalone"` is enabled, so `.next/standalone/server.js` is a
self-contained server for container platforms. Set the environment variables
above, run migrations against the production database, then start it.
Migrations are ordered so that `migrate deploy` works on an empty database —
there is no `db push` step that could create a schema the history does not know
about.

---

## Visual tour of every screen

`/tour/` is a chaptered map of the whole product — discover → decide → learn →
support → sign up → client workspace → operator console. Every card is a real
link and each one is status-checked against the running deployment when the page
loads (`/api/preview/route-status/`), so a broken screen shows up there instead
of hiding.

You can reach it from the footer link **Visual tour (all screens)**.

## Development preview environment

Some sandboxes cannot reach `binaries.prisma.sh`, `query1.finance.yahoo.com` or
Google Fonts. The repo stays fully functional there:

| Missing network capability | What the app does instead |
| --- | --- |
| Prisma engine download (`prisma generate`) | `postinstall` falls back to `scripts/prisma-engine-fallback.mjs`, which writes an offline client shim; `src/lib/prisma.ts` then uses the pg-backed data layer in `scripts/dev-pg-prisma.mjs` (same API surface: queries, nested includes, `$transaction`, `$queryRaw`). A normal install uses real Prisma — the fallback never runs. |
| Google Fonts at build time | `src/app/layout.tsx` no longer imports `next/font/google`. The brand face is self-hosted from `public/fonts/AxiSansVF.woff2`. |
| Market data host unreachable | `PREVIEW_PRICE_FEED=1` (dev only) serves a deterministic sample feed that is **always** labelled "PREVIEW SAMPLE FEED" / "sample prices" and never reported as live. Unset it and the API fails closed with a 503 as before. |
| Empty database | `npm run preview:db` starts a local PostgreSQL, applies `prisma/migrations`, and seeds labelled demo data; `npm run preview:seed` only reseeds. |

```bash
npm run preview:db      # database + demo client/operator accounts
npm run dev             # http://localhost:3000 (or use the live preview)
npm run test:journey    # 55-step client + operator flow over real HTTP
```

Preview credentials created by the seed (local only — the script refuses to run
with `NODE_ENV=production` or a non-local app URL):

| Role | Email | Password |
| --- | --- | --- |
| Client | `client@preview.local` | `Preview123!` |
| Operator | `operator@preview.local` | `Preview123!` |
| Journey test | `journey@preview.local` | `Preview123!` |

## Tests

```bash
npm test                            # 45 static/contract checks
npm run build                       # production build (verified with the offline fallback too)
npm run smoke                       # 29 HTTP security/contract checks against a running server
npm run test:journey                # full product journey, once the preview is seeded
```
