import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = new URL("../", import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), "utf8");
const exists = (p) => fs.existsSync(new URL(p, root));

/** Recursively collect every source file under src/. */
function sources(dir = new URL("src/", root), acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const next = new URL(entry.name + (entry.isDirectory() ? "/" : ""), dir);
    if (entry.isDirectory()) sources(next, acc);
    else acc.push(next);
  }
  return acc;
}

const allSource = sources().map((url) => ({ path: url.pathname, text: fs.readFileSync(url, "utf8") }));

test("no fabricated copy-trading performance data is rendered", () => {
  const page = read("src/app/copy-trading/page.tsx");
  // The old page shipped invented names and returns (e.g. "Liam Sterling", 78.45%).
  assert.doesNotMatch(page, /Liam Sterling|Ava Goldsmith|Noah Silver|Mia Bronson|Sophia Chalice/i);
  assert.doesNotMatch(page, /78\.45|79\.67|77\.89|80\.12|75\.12|74\.36/);
});

test("no hard-coded promotion codes are advertised on the public site", () => {
  const page = read("src/app/page.tsx");
  assert.doesNotMatch(page, /BONUS100/);
  assert.doesNotMatch(page, /up to \$5,000/);
});

test("marketing claims are not hard-coded", () => {
  const page = read("src/app/page.tsx");
  // These numbers were previously asserted without any backing source.
  assert.doesNotMatch(page, /650\+|450\+ instruments|24\/7|29 ?ms|20\+ liquidity/i);
  // Instrument/asset counts must come from the stats endpoint.
  assert.match(page, /\/api\/stats\//);
});

test("an unreachable market provider fails closed with no generated prices anywhere", () => {
  const provider = read("src/lib/market-provider.ts");
  const route = read("src/app/api/markets/route.ts");
  const hook = read("src/lib/useLiveMarkets.ts");

  // There is no sample/preview/synthetic price path left in the codebase. This
  // replaced an earlier, weaker assertion that merely required such a path to be
  // behind an env flag: generated prices existed at all was the problem.
  for (const [file, text] of [["provider", provider], ["route", route], ["hook", hook]]) {
    assert.doesNotMatch(text, /PREVIEW_PRICE_FEED|previewQuotes|previewQuote\b|PREVIEW_BASE/, `${file} must contain no sample price feed`);
    assert.doesNotMatch(text, /sample:\s*true|source:\s*"PREVIEW SAMPLE FEED"/, `${file} must not mint sample quotes`);
  }

  // The provider defines no price table of its own: every number comes from upstream.
  assert.doesNotMatch(provider, /const PREVIEW_BASE|fallbackPrice|synthetic|randomPrice/i);
  // A provider outage fails closed with a 5xx and no data payload.
  assert.match(route, /status: 503/);
  assert.doesNotMatch(route, /preview:\s*true/);
});

test("trading requires verification and a configured execution gateway", () => {
  const route = read("src/app/api/trades/route.ts");
  assert.match(route, /kycStatus !== "verified"/);
  assert.match(route, /EXECUTION_GATEWAY_NOT_CONFIGURED/);
  // A position may only be written from a confirmed broker fill.
  assert.match(route, /submitOrder/);
  assert.match(route, /outcome\.fill\.filledPrice/);
});

test("broker gateway fails closed and signs its requests", () => {
  const broker = read("src/lib/broker.ts");
  assert.match(broker, /EXECUTION_GATEWAY_NOT_CONFIGURED/);
  assert.match(broker, /createHmac\("sha256"/);
  assert.match(broker, /status: "filled"|String\(json\?\.status/);
});

test("sessions are server-side and revocable", () => {
  const session = read("src/lib/session.ts");
  assert.match(session, /hashToken/);
  assert.match(session, /revokedAt/);
  assert.match(session, /expiresAt/);
  const logout = read("src/app/api/auth/logout/route.ts");
  assert.match(logout, /revokedAt: new Date\(\)/);
  // Tokens must not be stored in localStorage by the client.
  const client = read("src/lib/client-auth.ts");
  assert.doesNotMatch(client, /localStorage\.setItem\("axi_token"/);
});

test("every authenticated route authorises from the database", () => {
  const guarded = [
    "src/app/api/user/portfolio/route.ts",
    "src/app/api/user/transactions/route.ts",
    "src/app/api/user/kyc/route.ts",
    "src/app/api/trades/route.ts",
    "src/app/api/watchlist/route.ts",
    "src/app/api/funding/methods/route.ts",
  ];
  for (const file of guarded) {
    const text = read(file);
    assert.match(text, /getAccountUser|requireAdmin/, `${file} must use the server-side guard`);
    assert.doesNotMatch(text, /verifyToken\(/, `${file} must not trust a bare JWT`);
  }
});

test("withdrawals are validated against the available balance", () => {
  const route = read("src/app/api/user/transactions/route.ts");
  assert.match(route, /type: "withdrawal", status: \{ in: \["pending", "paid"\] \}/);
  assert.match(route, /Withdrawal exceeds your available balance/);
});

test("KYC uploads store bytes in the database, not caller-supplied URLs", () => {
  const route = read("src/app/api/user/kyc/route.ts");
  assert.match(route, /req\.formData\(\)/);
  assert.match(route, /fileData: bytes/);
  assert.doesNotMatch(route, /fileUrl: fileUrl/);
  assert.ok(exists("src/app/api/user/kyc/[id]/route.ts"), "document streaming route is required");
});

test("migrations can be applied to an empty database", () => {
  const baseline = read("prisma/migrations/20260101000000_baseline/migration.sql");
  assert.match(baseline, /CREATE TABLE "User"/);
  const sessionMigration = read("prisma/migrations/20261211000000_real_sessions_kyc_watchlist/migration.sql");
  assert.match(sessionMigration, /CREATE TABLE IF NOT EXISTS "Session"/);
  assert.match(sessionMigration, /CREATE TABLE IF NOT EXISTS "WatchlistItem"/);
});

test("same-origin and preview-host preflights are allowed while hostile origins are not", () => {
  const middleware = read("src/middleware.ts");
  assert.match(middleware, /parsed\.host === host/);
  assert.match(middleware, /APP_ALLOWED_ORIGINS/);
});

// ---------------------------------------------------------------------------
// Regressions imported from the audit of leephil1907-lab/axitradescomplete.
// Each assertion encodes a failure that actually shipped in that app.
// ---------------------------------------------------------------------------

test("email links never fall back to a domain this deployment does not own", () => {
  const email = read("src/lib/email.ts");
  // The legacy app defaulted appUrl() to https://www.axitrades.com, so a
  // password-reset mail could point at a domain served by someone else.
  assert.doesNotMatch(email, /process\.env\.NEXT_PUBLIC_APP_URL\s*\|\|\s*["']https?:/);
  assert.doesNotMatch(email, /axitrades\.com/);
  assert.match(email, /function optionalLink\(/, "links must be omitted when no base URL is configured");
});

test("no production domain is hard-coded into page metadata or footers", () => {
  for (const file of ["src/app/layout.tsx", "src/app/forgot-password/page.tsx", "src/app/reset-password/page.tsx"]) {
    assert.doesNotMatch(read(file), /axitrades\.com/, `${file} must not pin a production domain`);
  }
});

test("the public assistant endpoint is rate limited", () => {
  const route = read("src/app/api/assistant/route.ts");
  assert.match(route, /rateLimit\(/, "an unthrottled public LLM proxy burns third-party credits");
});

test("money state is never persisted client-side", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /localStorage\.setItem\(\s*["'`][^"'`]*(balance|deposit|order|trade|pnl)/i, `${file} writes money state to localStorage`);
  }
});

test("schema changes live in migrations, never in runtime query strings", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /\bCREATE TABLE\b|\bALTER TABLE\b/i, `${file} mutates schema at runtime`);
  }
});

test("no plaintext trading password or P&L override can be set by an admin", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /tradingPassword/, `${file} stores a plaintext trading password`);
    assert.doesNotMatch(text, /pnlOverride/, `${file} fabricates P&L`);
  }
});

test("no hard-coded payout addresses ship in source", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /0x[0-9a-fA-F]{40}/, `${file} contains a hard-coded wallet address`);
    assert.doesNotMatch(text, /\bbc1q[0-9a-z]{25,}/, `${file} contains a hard-coded Bitcoin address`);
  }
});

test("instrument badges are served locally and degrade gracefully", () => {
  const icon = read("src/components/AssetIcon.tsx");
  assert.match(icon, /\/images\/symbols\//, "official symbol artwork must be served from the app");
  assert.doesNotMatch(icon, /https?:\/\//, "badges must not depend on a third-party host");
  assert.ok(exists("public/images/symbols/EURUSD.svg"));
  assert.ok(exists("public/images/symbols/XAUUSD.svg"));
  assert.ok(exists("public/images/symbols/BTCUSD.svg"));
});

test("stale provider prices are never labelled live", () => {
  const provider = read("src/lib/market-provider.ts");
  assert.match(provider, /MAX_QUOTE_AGE_MS/, "a staleness bound is required");
  assert.match(provider, /export function isQuoteFresh/);
  const route = read("src/app/api/markets/route.ts");
  assert.match(route, /isQuoteFresh/, "the markets route must derive `live` from quote age");
  assert.match(route, /stale: fresh\.length === 0/);
  const hook = read("src/lib/useLiveMarkets.ts");
  assert.match(hook, /payload\.stale/, "the UI must explain a suspended feed");
});

// ---------------------------------------------------------------------------
// Production standard: no substituted data, no ungated execution.
// ---------------------------------------------------------------------------

test("bid/ask is never derived from a single mid price", () => {
  const page = read("src/app/trading/page.tsx");
  // The feed publishes one mid. Rendering it as both sides presents a price the
  // provider never sent.
  assert.doesNotMatch(page, /Bid \(indicative\)/, "bid must not be relabelled from the mid");
  assert.doesNotMatch(page, /Ask \(indicative\)/, "ask must not be relabelled from the mid");
  assert.match(page, /Not provided by feed/, "the UI must state when a side is absent");
  assert.match(page, /hasTwoSided/, "sides render only when both exist");
});

test("market data never synthesises a spread", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /spread\s*=\s*(price|mid)\s*\*/, `${file} computes a spread from the mid`);
  }
});

test("orders are gated on the instrument market being open", () => {
  const route = read("src/app/api/trades/route.ts");
  assert.match(route, /marketStatus\(symbol\)/, "the order route must check the session");
  assert.match(route, /MARKET_CLOSED/, "a closed market must reject with a reason");
  assert.match(route, /opensAt/, "the rejection must say when the market reopens");
});

test("market sessions are computed in exchange timezones, not fixed UTC offsets", () => {
  const sessions = read("src/lib/market-sessions.ts");
  // Fixed offsets are wrong across daylight-saving boundaries.
  // The module must carry IANA zones and resolve local time with Intl in them.
  assert.match(sessions, /timezone:\s*"[A-Za-z]+\/[A-Za-z_]+"/, "sessions must declare an IANA timezone");
  assert.match(sessions, /timeZone,/, "local time must be resolved in the exchange timezone");
  assert.doesNotMatch(sessions, /utcOffset\s*[:=]\s*-?\d/, "no hard-coded UTC offset arithmetic");
  assert.doesNotMatch(sessions, /\butcOffset\s*:/, "no hand-maintained UTC offset table");
  assert.match(sessions, /HOLIDAYS/, "a holiday calendar must exist");
  assert.match(sessions, /alwaysOpen|windows\.length === 0/, "crypto must be continuous");
});

test("every pre-flight blocker names the missing requirement", () => {
  const page = read("src/app/trading/page.tsx");
  for (const code of ["KYC_REQUIRED", "MARKET_CLOSED", "EXECUTION_GATEWAY_NOT_CONFIGURED"]) {
    assert.match(page, new RegExp(code), `${code} must be surfaced to the user`);
  }
  assert.match(page, /BROKER_EXECUTION_URL/, "the user must be told which credentials are missing");
  // "This is not a simulation" is the honest disavowal and must be allowed.
  // Reject copy that OFFERS simulated behaviour instead.
  assert.doesNotMatch(page, /\b(simulated|paper|practice)\s+(execution|trading|order|fill)/i, "the UI must not offer simulated execution");
  assert.match(page, /not a simulation/i, "the UI must state plainly that nothing is simulated");
});

test("no demo, practice or sample account path exists", () => {
  for (const { path: file, text } of allSource) {
    assert.doesNotMatch(text, /\bdemoBalance\b|\bpractice\b|\bdemoAccount\b/i, `${file} references a demo/practice balance`);
    assert.doesNotMatch(text, /isDemo|accountType\s*[:=]\s*["']demo/i, `${file} introduces a demo account type`);
  }
});

test("nothing auto-approves a funding, withdrawal or KYC action", () => {
  const funding = read("src/app/api/user/transactions/route.ts");
  assert.match(funding, /status:\s*"pending"/, "funding starts pending");
  const kyc = read("src/app/api/user/kyc/route.ts");
  assert.doesNotMatch(kyc, /kycStatus:\s*"verified"/, "KYC submission must not self-verify");
});

// ---------------------------------------------------------------------------
// Crypto deposits and request-issued deposit details.
// ---------------------------------------------------------------------------

test("a declared crypto transaction hash cannot be reused", () => {
  const route = read("src/app/api/user/transactions/route.ts");
  assert.match(route, /txHash/, "crypto deposits must accept a declared hash");
  assert.match(route, /has already been submitted/, "a reused hash must be refused");
  assert.match(route, /senderAddress/, "the sending wallet must be recorded");
  // The declared hash is evidence for a reviewer, never a trigger for crediting.
  assert.doesNotMatch(route, /status:\s*"completed"[^}]*txHash/, "a declared hash must not complete a transaction");
});

test("request-based methods never ship their receiving account to the browser", () => {
  const authed = read("src/app/api/funding/methods/route.ts");
  assert.match(authed, /detailsOnRequest/, "the method payload must carry the request flag");
  assert.match(authed, /requestBased \? null : m\.walletAddress/, "wallet address must be withheld");
  assert.match(authed, /requestBased \? null : m\.payeeAccount/, "payee account must be withheld");
  const pub = read("src/app/api/funding/methods/public/route.ts");
  assert.doesNotMatch(pub, /walletAddress|payeeAccount|bankAccount/, "the public endpoint must expose no account details");
});

test("issued deposit details expire and are only issued by an admin", () => {
  const admin = read("src/app/api/admin/deposit-details/route.ts");
  assert.match(admin, /requireAdmin/, "issuing must be admin-only");
  assert.match(admin, /expiresAt/, "issued details must expire");
  assert.match(admin, /DEPOSIT_INSTRUCTIONS_TTL_HOURS/, "the TTL must be configurable");
  const client = read("src/app/api/user/deposit-details/route.ts");
  assert.match(client, /issued && !expired \? row\.details : null/, "expired details must not be revealed");
});

test("crypto deposit declarations are recorded, not trusted", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /senderAddress\s+String\?/);
  assert.match(schema, /txHash\s+String\?/);
  const migration = read("prisma/migrations/20261212000000_crypto_deposit_details/migration.sql");
  assert.match(migration, /ADD COLUMN IF NOT EXISTS "txHash"/);
  assert.match(migration, /Transaction_txHash_idx/);
});

test("an enabled method with no receiving account cannot accept a deposit", () => {
  const route = read("src/app/api/user/transactions/route.ts");
  assert.match(route, /hasReceivingAccount/, "deposits must require a configured receiving account");
  assert.match(route, /no receiving account configured/, "the refusal must say what is missing");
  assert.match(route, /!fundingMethod\.detailsOnRequest/, "request-based methods are exempt until details are issued");
});

test("a failed card checkout records nothing", () => {
  const route = read("src/app/api/payments/stripe/checkout/route.ts");
  const createIdx = route.indexOf("stripe.checkout.sessions.create");
  const txIdx = route.indexOf("prisma.transaction.create");
  assert.ok(createIdx > -1 && txIdx > -1, "both the session and the record must exist in the route");
  assert.ok(createIdx < txIdx, "the Stripe session must be created before a pending deposit is recorded");
  assert.match(route, /No payment was taken and nothing was recorded/, "a provider failure must say nothing was charged");
});

test("the Stripe webhook matches a server-issued reference, not a caller id", () => {
  const route = read("src/app/api/payments/stripe/webhook/route.ts");
  assert.match(route, /metadata\?\.transactionRef/, "matching must use the server-generated reference");
  assert.match(route, /paymentReference: reference/, "the transaction lookup must be by reference");
  assert.doesNotMatch(route, /metadata\?\.transactionId/, "a caller-supplied transaction id must not be trusted");
});

test("operator alerts never fabricate delivery", () => {
  const alerts = read("src/lib/alerts.ts");
  assert.match(alerts, /TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured/, "an unconfigured channel must report itself");
  assert.match(alerts, /401 Unauthorized/, "a rejected token must be reported, not swallowed");
});

test("the support number never appears in rendered markup", () => {
  const contact = read("src/app/contact/page.tsx");
  assert.doesNotMatch(contact, /wa\.me/, "the page must not link directly to wa.me");
  assert.match(contact, /\/api\/support\/whatsapp\//, "WhatsApp must route through our own redirect");
  const route = read("src/app/api/support/whatsapp/route.ts");
  assert.match(route, /NextResponse\.redirect/, "the redirect resolves the number server-side");
});

test("a password change revokes other sessions and never returns hashes", () => {
  const route = read("src/app/api/user/security/route.ts");
  assert.match(route, /prisma\.session\.deleteMany/, "other sessions must be revoked on a password change");
  assert.match(route, /tokenHash: \{ not: hashToken\(currentToken\) \}/, "the current session must survive, the rest must not");
  assert.match(route, /Current password is incorrect/, "the current password must be verified");
  assert.match(route, /fingerprint\(row\.tokenHash\)/, "sessions are identified by a short fingerprint");
  assert.doesNotMatch(route, /password: row\.password|password: user\.password/, "hashes must never be returned");
  assert.match(route, /where: \{ id: body\.sessionId, userId: account\.id \}/, "revocation must be scoped to the account");
});

test("public tool pages are not swallowed by the /trading auth prefix", () => {
  const mw = read("src/middleware.ts");
  assert.match(mw, /const onSegment = \(route: string\) => pathname === route \|\| pathname\.startsWith\(`\$\{route\}\/`\)/,
    "protected routes must match on a path segment boundary");
  assert.doesNotMatch(mw, /protectedRoutes\.some\(\(route\) => pathname\.startsWith\(route\)\)/,
    "a bare prefix match locks out /trading-tools and /trading-accounts");
});

// ---------------------------------------------------------------------------
// No demo identities, no sample data, and a signup that reaches the operator.
// ---------------------------------------------------------------------------

test("the seed creates no demo client account and no pre-approved identity", () => {
  const seed = read("scripts/dev/seed.mjs");
  // A seeded client account is a user with no sign-up behind it: it appears in
  // admin lists, in audit counts and in any "who uses this" question, and it was
  // never created by the flow the product actually enforces.
  assert.doesNotMatch(seed, /client@preview\.local/, "no seeded client account");
  // The two remaining accounts are harness infrastructure, not customers: the
  // journey account is what tests/journey.mjs drives, and the operator is the
  // admin console login. Neither is a trader a visitor could impersonate into a
  // funded portfolio, and neither is advertised anywhere on the site.
  const seededEmails = [...new Set([...seed.matchAll(/email: process\.env\.(PREVIEW_\w+) \|\| "([^"]+)"/g)].map((m) => m[2]))];
  assert.deepEqual(seededEmails.sort(), ["journey@preview.local", "operator@preview.local"], "only the harness and the operator are seeded");
  // No customer is ever born with money.
  assert.doesNotMatch(seed, /balance:\s*[1-9]/, "no account is born funded");
  // Ledger rows must not be fabricated either.
  assert.doesNotMatch(seed, /type: "deposit",[^}]*status: "completed"/, "no completed deposits are seeded");
  assert.doesNotMatch(seed, /type: "withdrawal"/, "no withdrawals are seeded");
});

test("registration records the applicant and notifies the operator", () => {
  const route = read("src/app/api/auth/register/route.ts");
  // The account row is the record admin controls; it must be written here.
  assert.match(route, /tx\.user\.create/, "registration writes the user row inside a transaction");
  assert.match(route, /writeAuditLog/, "registration is audited");
  // Consent is recorded with evidence, not a bare boolean.
  assert.match(route, /LEGAL_VERSIONS/);
  // The applicant is notified, and the code is delivered through one path that
  // reports whether it actually went out.
  assert.match(route, /deliverOtp/);
});

test("the header never offers sign-in to a signed-in visitor", () => {
  const header = read("src/components/SiteHeader.tsx");
  // Auth state is fetched from the session endpoint, not inferred from a prop.
  assert.match(header, /\/api\/auth\/me\//);
  // Both the desktop and mobile surfaces branch on it.
  assert.match(header, /user \?/, "desktop auth area branches on the session");
  assert.match(header, /Sign out/, "a signed-in visitor gets a way out");
  assert.match(header, /Dashboard/);
});

test("every country picker reads the same full dataset", () => {
  const data = read("src/lib/countries-data.ts");
  const count = (data.match(/code: "/g) ?? []).length;
  assert.ok(count >= 240, `expected the full ISO list, got ${count}`);
  // No hand-typed duplicates like "Korea, North" alongside "North Korea" — check
  // the data rows only, since the doc comment quotes the bad form as an example.
  const rows = data.split("\n").filter((line) => line.trimStart().startsWith("{ code:"));
  assert.ok(rows.length >= 240, "every country is a data row");
  assert.ok(rows.every((line) => /^\s*\{ code: "[A-Z]{2}", name: "/.test(line)), "rows are generated, not hand-typed");
  assert.ok(!rows.some((line) => line.includes("Korea, North")), "no duplicate naming");
  const picker = read("src/components/CountrySelect.tsx");
  assert.match(picker, /aria-activedescendant/, "the combobox is keyboard-operable");
  assert.match(picker, /isRestrictedCountry/, "restriction is enforced in the picker");
});
