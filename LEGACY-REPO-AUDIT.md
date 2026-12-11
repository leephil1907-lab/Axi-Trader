# Legacy repo audit — `leephil1907-lab/axitradescomplete`

**Audited commit:** `047b2ff` · **Audited:** 2026-12-11 · **Method:** read-only static audit + side-by-side run against this repo

You asked what went wrong with the earlier build, what (if anything) is worth keeping, and
whether any of it can damage Axi-Trader. This document answers all three.

**Verdict: take the artwork. Take nothing else. No code was ported.**

---

## 1. Contents of this repo

| Path | Contents |
|---|---|
| `public/images/symbols/*.svg` | 11 official Axi instrument badges (EURUSD, GBPUSD, USDJPY, GBPJPY, XAUUSD, XAUEUR, XAUAUD, XAGUSD, BTCUSD, ETHUSD, XRPUSD) |
| `public/images/promo-cfds.jpg` | Axi campaign photography — runner on a ridge (resized to 16:9 from `campaign-runner.jpg`) |
| `public/images/promo-platforms.jpg` | Axi hero artwork, right-anchored 16:9 crop of `axi_desktop_hero.jpg` |

Source files, for provenance: `src/assets/axi-symbols/` and `src/assets/axi-official/` in the legacy repo.
`promo-crypto.png` (Axi isometric phone with BTC/ETH/XRP cards) was already in this repo and is retained.

---

## 2. Why the old build "started building nonsense"

### 2.1 Root cause of the state loss: persistence to ephemeral disk

`server.ts:1630-1658`

```ts
const DATA_DIR = path.join(process.cwd(), 'data');
function readDataFile<T = any>(filename: string, defaultVal: T): T { ... }
function writeDataFile(...) { ... }
```

Users, deposits and orders were written to `data/*.json` **inside the container**. On Render
every redeploy/restart resets that filesystem, so accounts and balances silently vanished.
`MIGRATION.md`'s "Zero Mock Data" claim is contradicted by this code path.

### 2.2 Schema created as a side effect of serving traffic

`server/postgres.ts:33,37`, `server/controlPlane.ts:15`, `server/fundingControlPlane.ts:15`

`CREATE TABLE IF NOT EXISTS …` followed by a wall of
`ALTER TABLE axi_users ADD COLUMN IF NOT EXISTS …` runs at runtime, not as a migration.
Five modules each open their own `pg.Pool`. Schema and data therefore disagree depending on
which request got there first — the classic source of "it worked yesterday".

### 2.3 It defeats its own honesty rule

- `server.ts:2146-2171` — `POST /api/users/:id/pnl` accepts `pnlOverride` / `pnlPercentage`
  from an admin and shows it to the user as their performance. This is fabricated P&L.
- The same handler stores `user.tradingPassword = newPassword` **in plaintext** (`server.ts:2171`).

### 2.4 Fake execution, presented as trading

- `src/components/DashboardView.tsx:210` — "Practice (demo) execution engine".
- `src/components/MarketsView.tsx:1134` — orders synthesised in the browser with
  `executionVenue: 'AxiCorp-Demo Server'` / `'Not connected'`.
- There is no broker gateway anywhere in the repo. Orders were always theatre.

### 2.5 Money-moving endpoints exposed without real authorisation

`server.ts:377` `POST /api/webhook/trading-signals` (public webhook), `server.ts:3289`
`/api/telegram/notify`, `/api/email/send`, `/api/admin/change-password`. 80 routes sit in one
157 KB file mixing public, admin and user surfaces with no route-level policy.

### 2.6 Real payout addresses committed to source

`server/postgres.ts:8-16` — USDC/ETH/BNB `0x12107F3e…`, BTC `bc1qndch4…`, USDT TRC20, SOL and
XRP (with memo `1476340`) are hard-coded as default deposit wallets. Those addresses ship to
anyone who can read the repo.

### 2.7 Two auth systems, two databases

Firebase client auth + `ADMIN_PASSWORD_HASH`/`ADMIN_SESSION_SECRET` admin auth; Firestore **and**
Postgres, kept in loose sync. Plus a committed `firebase-applet-config.json` containing a live
`AIza…` API key.

### 2.8 A market feed that cannot be serverless

`server.ts:902-905` — `setInterval(updateLiveMarkets, 2000)` guarded by an `isServerless` check,
with 3 s provider timeouts and a 30 s staleness window. It needs an always-on paid instance, which
is exactly what `todo.md` records: the Vercel deployment returned a 100% error rate.

### 2.9 Deployment instructions that contradict each other

`render.yaml` + `DEPLOYMENT.md` say "Render only"; `todo.md` documents the Vercel failure;
`Dockerfile` builds a `dist/server.cjs` bundle; root `server.ts` and `server/` duplicate each
other, as do `emailService.ts` and `server/emailService.ts`, and `eslint.config.js`/`.mjs`.

---

## 3. Things deliberately **not** taken

| Item | Why |
|---|---|
| All Express routes and `server/*.ts` | Architecture is unfit; see 2.1–2.9 |
| `data/*.json` persistence layer | Loses data on every deploy |
| Firebase auth + Firestore | We have DB-backed sessions with revocation |
| `pnlOverride` / admin P&L editing | Fabricated performance |
| "Practice (demo) execution engine" | Simulated trading, explicitly out of scope |
| Crypto wallet defaults | Real addresses; ours are admin-configured, never seeded in source |
| `emailService.ts` templates | Ours are already escaped, shared-layout, and fail closed |
| `axi_indices_scene.jpg` | Contains a **MetaQuotes demo-account** screenshot (`10000000 … Demo Account`) — would ship a fake account |
| `axi_brand_refresh.jpg` | 15 KB thumbnail of axi.com's own site; too low-res and someone else's screenshot |
| `campaign-clock.jpg` | No trading relevance |
| `promo-select.jpg` / `promo-ai.jpg` (ours, now deleted) | "$1 million USD", "Edge Score 77", "POWER UP YOUR TRADING STRATEGY WITH AI", "Compare the EPS of Nvidia and Alibaba since 2021" were baked into the pixels |

> The two images we deleted were our own, not theirs — they came in with the original import.
> Both asserted things this deployment cannot substantiate, and copy inside an image cannot be
> corrected by any later edit. That is why they are gone rather than rewritten.

---

## 4. Defects in **our** build that this audit surfaced

These were found by running their failure modes as a checklist against Axi-Trader.

| # | Defect | Location | Fix |
|---|---|---|---|
| 1 | `appUrl()` defaulted to `https://axitrades.com` — a domain this deployment does not own. Password-reset and welcome emails would link there. | `src/lib/email.ts:7` | Returns `null` when unset; `optionalLink()` omits the button entirely |
| 2 | Production domain pinned in page metadata | `src/app/layout.tsx:11` | Uses `NEXT_PUBLIC_APP_URL`, falls back to `localhost` |
| 3 | `© AxiTrades · www.axitrades.com` hard-coded in two footers | `forgot-password/page.tsx:52`, `reset-password/page.tsx:99` | Removed |
| 4 | `/api/assistant` was an **unauthenticated, unthrottled** LLM proxy — free key-burn | `src/app/api/assistant/route.ts` | `rateLimit("assistant-chat", ip, 20, 10 min)` + `Retry-After` |
| 5 | Provider prices with old timestamps were reported as `live: true` | `src/lib/market-provider.ts`, `api/markets/route.ts` | `isQuoteFresh()` with a 15-minute bound; response carries `stale`, `freshCount`, `latestQuoteAt`; UI states the suspension instead of claiming live |
| 6 | `AssetIcon` was dead code and clipped the wide pair artwork into a circle | `src/components/AssetIcon.tsx` | Rewritten: local badges in a 16:10 box, category-glyph fallback; now rendered in the markets table |

`AssetIcon` was previously imported nowhere. It is now used on `/markets/`.

---

## 5. What was verified afterwards

| Check | Result |
|---|---|
| `npx tsc --noEmit` | 0 errors |
| `npm run build` | ✓ Compiled successfully |
| `npm test` | **27/27** (was 18; +9 regression tests below) |
| `BASE_URL=… node tests/smoke.mjs` | **29/29** |
| `/api/markets/` | `live: true`, `freshCount: 27/30`, `latestQuoteAt` fresh |
| Symbol assets over HTTP | `EURUSD`, `XAUUSD`, `BTCUSD` → 200 |
| Visual | `/markets/` badges render correctly, nothing cropped |

Nine assertions were added to `tests/data-integrity.test.mjs` so these can never come back:

1. email links never fall back to an unowned domain
2. no production domain in metadata or footers
3. the assistant endpoint is rate limited
4. money state is never persisted client-side
5. schema changes live in migrations, never runtime query strings
6. no plaintext trading password, no P&L override
7. no hard-coded payout addresses
8. instrument badges are local and degrade gracefully
9. stale provider prices are never labelled live

---

## 6. On the market data you will see locally

`EURUSD 1.0786` and `BTCUSD 46,583` look like 2023 levels. They are not our invention:
Yahoo Finance returned exactly those values with a **current** `regularMarketTime`, and the
markets page attributes them ("Yahoo Finance · updated 20:06"). Our pass-through is faithful.

Two honest consequences:

- A single mid price is all that feed provides, so bid/ask in the ticket remain labelled
  *indicative*.
- Attached providers can be wrong or frozen. That is now *visible* (defect 5) rather than
  silently presented as live. Any deployment that must guarantee accuracy should point
  `MARKET_DATA_URL` at a contracted feed.

---

## 7. Deployment note

Supabase and Vercel are connected but **switched off**. Turn one on before any deploy —
nothing in this repo pushes itself. Until then this runs locally exactly as verified above.
