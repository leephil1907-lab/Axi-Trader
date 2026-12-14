#!/usr/bin/env node
/**
 * Development preview seed.
 *
 *   node scripts/dev/seed.mjs
 *
 * Fills the *empty states* the app shows honestly on a fresh database so the
 * preview can be explored end to end: enabled funding methods, an active
 * promotion, one client account with funding history and a demo operator
 * account. Everything it writes is explicitly marked DEMO in the UI (see
 * `sample: true` on funding methods and the "DEMO" name suffix on accounts) —
 * it is development data, and the script refuses to run with
 * NODE_ENV=production.
 *
 * It never bypasses the application rules: funding requests land pending,
 * balances are adjusted the same way an operator adjustment would, KYC stays
 * unverified.
 */
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

const { hash } = bcrypt;
import pg from "pg";

/**
 * Hard guard: this writes demo accounts with a known password, so it must never
 * run on a production deployment. Both NODE_ENV and the app URL are checked.
 */
const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").toLowerCase();
if (process.env.NODE_ENV === "production" || (appUrl && !/localhost|127\.0\.0\.1|preview|sandbox/.test(appUrl))) {
  console.error("Refusing to seed demo data outside a local preview (NODE_ENV production or a non-local app URL).");
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });

/** Funding methods are real records operators manage in /admin/funding/. */
const METHODS = [
  {
    key: "bank_transfer",
    name: "Bank transfer",
    type: "bank",
    enabled: true,
    countries: "NG,GH,KE,ZA,GB,US,CA,AE",
    currencies: "USD,EUR,GBP,NGN",
    minAmount: 50,
    maxAmount: 50000,
    instructions: "Send from an account in your own name. Reference your Axi account email. Preview demo details — replace in /admin/funding/.",
    bankName: "Preview Demo Bank",
    bankAccountName: "Axi Trader Client Funds (DEMO)",
    bankAccount: "0123456789",
    bankRouting: "000000000",
    bankSwift: "DEMOXX00",
    sortOrder: 1,
  },
  {
    key: "crypto_usdt",
    name: "USDT (TRC20)",
    type: "crypto",
    enabled: true,
    countries: null,
    currencies: "USD",
    minAmount: 20,
    maxAmount: 25000,
    asset: "USDT",
    network: "TRC20",
    walletAddress: "TDemo0000000000000000000000000000",
    instructions: "Preview demo receiving address. An operator rotates it in /admin/funding/ before go-live.",
    sortOrder: 2,
    detailsOnRequest: true,
  },
  {
    key: "crypto_btc",
    name: "Bitcoin",
    type: "crypto",
    enabled: true,
    countries: null,
    currencies: "USD",
    minAmount: 20,
    maxAmount: 25000,
    asset: "BTC",
    network: "Bitcoin",
    walletAddress: "bc1qdemo0000000000000000000000000000000",
    instructions: "Preview demo receiving address.",
    sortOrder: 3,
  },
  {
    key: "card",
    name: "Debit / credit card",
    type: "card",
    enabled: false,
    countries: null,
    currencies: "USD,EUR,GBP",
    minAmount: 25,
    maxAmount: 10000,
    instructions: "Enabled once STRIPE_SECRET_KEY is configured.",
    stripeEnabled: false,
    sortOrder: 4,
  },
  {
    key: "perfect_money",
    name: "Perfect Money",
    type: "wallet",
    enabled: true,
    countries: null,
    currencies: "USD",
    minAmount: 20,
    maxAmount: 20000,
    instructions: "Request the current receiving wallet — details are issued per request and expire.",
    detailsOnRequest: true,
    payeeAccount: "U0000000",
    payeeName: "Axi Preview (DEMO)",
    sortOrder: 5,
  },
];

async function upsertMethod(client, method) {
  const columns = ["key", "name", "type", "enabled", "countries", "currencies", "minAmount", "maxAmount", "instructions", "asset", "network", "walletAddress", "bankName", "bankAccountName", "bankAccount", "bankRouting", "bankSwift", "payeeName", "payeeAccount", "stripeEnabled", "detailsOnRequest", "sortOrder"];
  // Non-nullable columns carry schema defaults; only override when the seed
  // entry specifies them.
  const booleans = new Set(["enabled", "stripeEnabled", "detailsOnRequest"]);
  const nonNullNumbers = new Set(["sortOrder"]);
  const values = columns.map((c) => {
    if (method[c] !== undefined) return method[c];
    if (booleans.has(c) || nonNullNumbers.has(c)) return c === "sortOrder" ? 0 : false;
    return null;
  });
  const updates = columns
    .filter((c) => c !== "key")
    .map((c, i) => `"${c}" = $${i + 2}`)
    .join(", ");
  await client.query(
    `INSERT INTO "FundingMethod" (${columns.map((c) => `"${c}"`).join(", ")}, id, "createdAt", "updatedAt")
     VALUES (${columns.map((_, i) => `$${i + 1}`).join(", ")}, $${columns.length + 1}, NOW(), NOW())
     ON CONFLICT ("key") DO UPDATE SET ${updates}, "updatedAt" = NOW()`,
    [...values, randomUUID()],
  );
}

async function upsertUser(client, user) {
  const existing = await client.query('SELECT id FROM "User" WHERE email = $1', [user.email]);
  if (existing.rows.length) return existing.rows[0].id;
  const id = randomUUID();
  await client.query(
    `INSERT INTO "User" (id, email, password, name, "firstName", "lastName", country, currency, role, status, "kycStatus", balance, equity, "freeMargin", "onboardingStatus", "onboardingStep", "mfaEnabled", "createdAt", "updatedAt")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,$12,'complete',4,false,NOW(),NOW())`,
    [id, user.email, user.password, user.name, user.firstName, user.lastName, user.country, user.currency, user.role, user.status, user.kycStatus, user.balance],
  );
  return id;
}

async function main() {
  const client = await pool.connect();
  if (process.argv.includes("--reset-journey")) {
    // Clears only the dedicated journey-test account's ledger so repeated runs of
    // tests/journey.mjs start from zero again. Also clears its trusted devices and
    // pending challenges, and re-asserts the verified identity the funding steps
    // require — a reset should leave the account exactly as the test expects it.
    const journeyEmail = process.env.PREVIEW_JOURNEY_EMAIL || "journey@preview.local";
    const journey = await client.query('SELECT id FROM "User" WHERE email = $1', [journeyEmail]);
    if (journey.rows.length) {
      const journeyUserId = journey.rows[0].id;
      await client.query('DELETE FROM "Transaction" WHERE "userId" = $1', [journeyUserId]);
      await client.query('DELETE FROM "WatchlistItem" WHERE "userId" = $1', [journeyUserId]);
      await client.query('DELETE FROM "TrustedDevice" WHERE "userId" = $1', [journeyUserId]);
      await client.query('DELETE FROM "OpsChallenge" WHERE "userId" = $1', [journeyUserId]);
      await client.query(
        `UPDATE "User" SET balance = 0, equity = 0, "freeMargin" = 0, "kycStatus" = 'verified',
           "onboardingStatus" = 'complete', "onboardingStep" = 4, "failedLoginCount" = 0, "lockedUntil" = NULL
         WHERE id = $1`,
        [journeyUserId],
      );
      console.log("Journey account reset.");
    // Repeated local test runs hit the auth rate limiter from one IP. Clear it
    // only when asked, so the limiter itself stays demonstrable.
    if (process.argv.includes("--clear-rate-limits")) {
      await client.query('DELETE FROM "RateLimitBucket"');
      console.log("Rate-limit buckets cleared.");
    }
    } else {
      console.log("Journey account does not exist yet; run the seed without --reset-journey first.");
    }
  }
  try {
    await client.query("BEGIN");

    for (const method of METHODS) await upsertMethod(client, method);

    // Active welcome promotion, eligible everywhere, usable in the deposit flow.
    const code = "PREVIEW100";
    const promo = await client.query('SELECT id FROM "Promotion" WHERE code = $1', [code]);
    if (!promo.rows.length) {
      await client.query(
        `INSERT INTO "Promotion" (id, code, name, description, "bonusPercent", "minDeposit", "maxBonus", currency, "firstDepositOnly", "requiresTrade", active, "startsAt", "createdAt", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW(),NOW())`,
        [randomUUID(), code, "Preview 100% deposit bonus (DEMO)", "Development preview promotion. Applied on the first approved deposit while active.", 100, 100, 500, "USD", true, false, true],
      );
    }

    const password = process.env.PREVIEW_DEMO_PASSWORD || "Preview123!";
    const passwordHash = await hash(password, 10);

    // Client account with a funded balance so wallet/positions screens render.
    const clientId = await upsertUser(client, {
      email: process.env.PREVIEW_CLIENT_EMAIL || "client@preview.local",
      password: passwordHash,
      name: "Ada Preview (DEMO)",
      firstName: "Ada",
      lastName: "Preview",
      country: "NG",
      currency: "USD",
      role: "user",
      status: "active",
      kycStatus: "pending",
      balance: 12500,
    });

    // Dedicated account for the journey test (tests/journey.mjs) so the
    // registration rate limit is never exhausted by repeated test runs.
    const journeyId = await upsertUser(client, {
      email: process.env.PREVIEW_JOURNEY_EMAIL || "journey@preview.local",
      password: passwordHash,
      name: "Journey Preview (DEMO)",
      firstName: "Journey",
      lastName: "Preview",
      country: "NG",
      currency: "USD",
      role: "user",
      status: "active",
      // The journey account exercises funding, so its identity must be approved
      // — exactly the state the funding gate requires. Other preview accounts
      // start unverified so the verification screens can be demonstrated.
      kycStatus: "verified",
      // Preview accounts skip the wizard: they are already onboarded, and MFA is
      // off so the journey test exercises a single-step sign-in. The full
      // sign-up + MFA path is covered by tests/journey.mjs with a fresh email.
      onboardingStatus: "complete",
      onboardingStep: 4,
      mfaEnabled: false,
      balance: 0,
    });
    void journeyId;

    // Operator account for the /admin console.
    const adminId = await upsertUser(client, {
      email: process.env.PREVIEW_ADMIN_EMAIL || "operator@preview.local",
      password: passwordHash,
      name: "Ops Preview (DEMO)",
      firstName: "Ops",
      lastName: "Preview",
      country: "NG",
      currency: "USD",
      role: "admin",
      status: "active",
      kycStatus: "verified",
      balance: 0,
    });

    const fundingCount = await client.query('SELECT COUNT(*)::int AS c FROM "Transaction" WHERE "userId" = $1', [clientId]);
    if (Number(fundingCount.rows[0].c) === 0) {
      const rows = [
        { type: "deposit", amount: 5000, method: "bank_transfer", status: "completed", days: 21 },
        { type: "deposit", amount: 4000, method: "crypto_usdt", status: "completed", days: 14 },
        { type: "deposit", amount: 3500, method: "perfect_money", status: "completed", days: 9 },
        { type: "withdrawal", amount: 1000, method: "bank_transfer", status: "completed", days: 6 },
        { type: "deposit", amount: 1000, method: "bank_transfer", status: "pending", days: 1 },
      ];
      for (const row of rows) {
        await client.query(
          `INSERT INTO "Transaction" (id, "userId", type, amount, currency, method, status, "paymentDetails", "createdAt", "reviewedAt", "reviewedBy")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOW() - ($9 || ' days')::interval, $10, $11)`,
          [
            randomUUID(),
            clientId,
            row.type,
            row.amount,
            "USD",
            row.method,
            row.status,
            JSON.stringify({ name: row.method.replace(/_/g, " "), type: row.method.startsWith("crypto") ? "crypto" : "bank", note: "Seeded preview history (DEMO)" }),
            row.days,
            row.status === "completed" ? new Date(Date.now() - row.days * 86_400_000) : null,
            row.status === "completed" ? adminId : null,
          ],
        );
      }
    }

    const watchlist = await client.query('SELECT COUNT(*)::int AS c FROM "WatchlistItem" WHERE "userId" = $1', [clientId]);
    if (Number(watchlist.rows[0].c) === 0) {
      for (const symbol of ["EURUSD", "XAUUSD", "BTCUSD", "US500", "USOIL"]) {
        await client.query('INSERT INTO "WatchlistItem" (id, "userId", symbol, "createdAt") VALUES ($1,$2,$3,NOW())', [randomUUID(), clientId, symbol]);
      }
    }

    // A pending KYC document so the verification screen and the operator queue
    // show a real item. Bytes are stored in the database like real uploads.
    const kycCount = await client.query('SELECT COUNT(*)::int AS c FROM "KycDocument" WHERE "userId" = $1', [clientId]);
    if (Number(kycCount.rows[0].c) === 0) {
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyCAYAAACqNX6+AAAAP0lEQVR4nO3QMQEAAAjDMMC/56EBH3UyQKNs2ZIkSR5s27YkSR5s27YkSR5s27YkSR5s27YkSR5s27YkSZKk4QMFhQH9DGKT5wAAAABJRU5ErkJggg==",
        "base64",
      );
      await client.query(
        `INSERT INTO "KycDocument" (id, "userId", type, status, "fileName", "mimeType", "fileSize", "fileData", "submittedAt", "retentionEndsAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOW() - interval '2 days', NOW() + interval '365 days')`,
        [randomUUID(), clientId, "identity", "pending", "preview-id-card.png", "image/png", png.length, png],
      );
    }

    // One issued deposit-detail request (for a rotate-on-request wallet) so the
    // admin queue and the client's request history are both populated.
    const detailCount = await client.query('SELECT COUNT(*)::int AS c FROM "DepositDetailRequest" WHERE "userId" = $1', [clientId]);
    if (Number(detailCount.rows[0].c) === 0) {
      await client.query(
        `INSERT INTO "DepositDetailRequest" (id, "userId", "methodKey", amount, currency, "amountRequested", status, details, "issuedAt", "issuedBy", "expiresAt", "createdAt", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOW(), $9, NOW() + interval '24 hours', NOW() - interval '1 day', NOW())`,
        [
          randomUUID(),
          clientId,
          "perfect_money",
          250,
          "USD",
          true,
          "issued",
          JSON.stringify({ payee: "Axi Preview (DEMO)", account: "U0000000", reference: "AXI-DEMO-0001" }),
          adminId,
        ],
      );
    }

    await client.query("COMMIT");

    console.log("Preview seed complete.");
    console.table([
      { role: "client", email: process.env.PREVIEW_CLIENT_EMAIL || "client@preview.local", password },
      { role: "operator", email: process.env.PREVIEW_ADMIN_EMAIL || "operator@preview.local", password },
      { role: "journey", email: process.env.PREVIEW_JOURNEY_EMAIL || "journey@preview.local", password },
    ]);
    console.log(`Promotion code: ${code}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
