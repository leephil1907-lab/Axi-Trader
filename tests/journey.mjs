#!/usr/bin/env node
/**
 * Journey test: the full client + operator flow, over real HTTP.
 *
 *   BASE_URL=http://127.0.0.1:3000 \
 *   SMOKE_ADMIN_EMAIL=operator@preview.local SMOKE_ADMIN_PASSWORD=Preview123! \
 *   node tests/journey.mjs
 *
 * Unlike the smoke suite (security guarantees), this walks the product path a
 * person actually takes: register → sign in → see the workspace → submit a
 * funding request → an operator approves it → the balance moves → the ledger
 * shows it → a withdrawal is capped by what is available. Every assertion is a
 * live HTTP call; it never seeds state by writing to the database directly.
 */

const BASE = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const stamp = Date.now();
const password = "JourneyPass1!";
const email = `journey.${stamp}@example.com`;
const adminEmail = process.env.SMOKE_ADMIN_EMAIL;
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD;

let pass = 0;
let fail = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    pass += 1;
    console.log(`  ok   ${name}`);
  } else {
    fail += 1;
    failures.push(name);
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function jar() {
  const cookies = new Map();
  return {
    absorb(res) {
      for (const line of res.headers.getSetCookie?.() || []) {
        const [pair] = line.split(";");
        const idx = pair.indexOf("=");
        const key = pair.slice(0, idx);
        const value = pair.slice(idx + 1);
        if (!value || /expires=Thu, 01 Jan 1970/i.test(line)) cookies.delete(key);
        else cookies.set(key, value);
      }
    },
    header() {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    clear() {
      cookies.clear();
    },
  };
}

async function request(jarRef, path, { method = "GET", body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(jarRef.header() ? { Cookie: jarRef.header() } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  jarRef.absorb(res);
  const contentType = res.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await res.json().catch(() => ({})) : await res.text();
  return { status: res.status, payload, headers: res.headers };
}

async function main() {
  console.log(`Journey against ${BASE}\n`);
  const client = jar();
  const operator = jar();

  // 1. Public entry points
  console.log("Public entry");
  for (const path of ["/", "/tour/", "/markets/", "/register/", "/login/", "/pricing/", "/platforms/"]) {
    const res = await request(client, path);
    check(`GET ${path} → 200`, res.status === 200, `got ${res.status}`);
  }
  const tourProbe = await request(client, "/api/preview/route-status/");
  check("tour status endpoint answers", tourProbe.status === 200 && Array.isArray(tourProbe.payload.routes));
  check("tour reports no broken screens", (tourProbe.payload.routes || []).every((r) => r.status === 200 || (r.status >= 300 && r.status < 400)), JSON.stringify((tourProbe.payload.routes || []).filter((r) => !(r.status === 200 || (r.status >= 300 && r.status < 400)))));

  // 2. Protected routes redirect anonymous visitors
  console.log("\nAccess control");
  for (const path of ["/dashboard/", "/trading/", "/wallet/", "/positions/", "/admin/"]) {
    const res = await request(client, path);
    check(`GET ${path} redirects anonymous → /login/`, res.status >= 300 && res.status < 400 && String(res.headers.get("location") || "").includes("/login/"), `got ${res.status}`);
  }

  // 3. Registration. The endpoint is rate limited per IP (5/hour), which a test
  //    suite would exhaust, so a dedicated throwaway account is used when the
  //    preview credentials are supplied (JOURNEY_EMAIL / JOURNEY_PASSWORD);
  //    otherwise the real registration path is exercised.
  console.log("\nRegistration");
  let registeredUser;
  const dedicatedEmail = process.env.JOURNEY_EMAIL;
  const dedicatedPassword = process.env.JOURNEY_PASSWORD;
  if (dedicatedEmail && dedicatedPassword) {
    const login = await request(client, "/api/auth/login/", { method: "POST", body: { email: dedicatedEmail, password: dedicatedPassword } });
    check("dedicated journey account signs in", login.status === 200, JSON.stringify(login.payload).slice(0, 160));
    // Preview accounts have MFA disabled, so sign-in completes in one step.
    // The MFA branch itself is covered by tests/auth.mjs.
    check("sign-in returns step=done for a pre-onboarded account", login.payload.step === "done", String(login.payload.step));
    registeredUser = login.payload.user;
    check("session cookie issued", Boolean(client.header().includes("axi_token")));
  } else {
    const register = await request(client, "/api/auth/register/", {
      method: "POST",
      body: { email, password, firstName: "Journey", lastName: `Client${stamp}`, country: "NG", currency: "USD" },
    });
    check("POST /api/auth/register/ → 201", register.status === 201, JSON.stringify(register.payload).slice(0, 160));
    registeredUser = register.payload.user;
    check("session cookie issued", Boolean(client.header().includes("axi_token")));
  }

  const me = await request(client, "/api/auth/me/");
  check("GET /api/auth/me/ → 200", me.status === 200);
  // The dedicated journey account is seeded verified so the funding steps below
  // exercise the money paths rather than the verification gate (which
  // tests/auth.mjs covers explicitly).
  check(
    dedicatedEmail ? "journey account is verified for funding" : "new account starts unverified",
    dedicatedEmail ? me.payload.user?.kycStatus === "verified" : me.payload.user?.kycStatus === "not_started",
    me.payload.user?.kycStatus,
  );
  check("new account starts at zero balance", Number(me.payload.user?.balance) === 0, me.payload.user?.balance);

  // 4. Client workspace pages render for a signed-in account
  console.log("\nClient workspace");
  for (const path of ["/dashboard/", "/trading/", "/positions/", "/wallet/", "/deposit/", "/withdraw/", "/accounts/", "/settings/", "/verify/", "/watchlist/", "/dashboard/security/"]) {
    const res = await request(client, path);
    check(`GET ${path} → 200`, res.status === 200, `got ${res.status}`);
  }

  // 5. Watchlist persists
  console.log("\nWatchlist");
  const add = await request(client, "/api/watchlist/", { method: "POST", body: { symbol: "EURUSD" } });
  check("POST /api/watchlist/ → 201", add.status === 201, `got ${add.status}`);
  const list = await request(client, "/api/watchlist/");
  check("watchlist contains EURUSD", (list.payload.symbols || []).includes("EURUSD"));

  // 6. Funding methods are real
  console.log("\nFunding");
  const methods = await request(client, "/api/funding/methods/");
  check("GET /api/funding/methods/ → 200", methods.status === 200, JSON.stringify(methods.payload).slice(0, 200));
  const enabled = (methods.payload.methods || []).filter((m) => m.type);
  check("at least one funding method is enabled", enabled.length > 0, `${enabled.length} methods`);
  const method = enabled.find((m) => m.key === "bank_transfer") || enabled[0];
  if (!method) throw new Error("No enabled funding method available; run scripts/dev/seed.mjs first.");

  const deposit = await request(client, "/api/user/transactions/", {
    method: "POST",
    body: { type: "deposit", amount: 1500, currency: "USD", method: method.key },
  });
  check("POST deposit request → 201", deposit.status === 201, JSON.stringify(deposit.payload).slice(0, 160));
  const transactionId = deposit.payload.transaction?.id;

  const ledgerPending = await request(client, "/api/user/transactions/");
  const pendingRow = (ledgerPending.payload.transactions || []).find((t) => t.id === transactionId);
  check("deposit appears in the ledger as pending", pendingRow?.status === "pending", pendingRow?.status);

  // 7. Withdrawals cannot exceed the balance
  const overdraft = await request(client, "/api/user/transactions/", {
    method: "POST",
    body: { type: "withdrawal", amount: 999999, currency: "USD", method: method.key, details: "Journey test" },
  });
  check("over-withdrawal is refused → 409", overdraft.status === 409, `got ${overdraft.status}`);

  // 8. Trading stays gated
  const trade = await request(client, "/api/trades/", {
    method: "POST",
    body: { symbol: "EURUSD", side: "buy", volume: 0.1 },
  });
  check("order without verification/gateway → refused", trade.status >= 400, `got ${trade.status}`);
  check("refusal explains the blocker", typeof trade.payload.error === "string" || typeof trade.payload.blockers !== "undefined", JSON.stringify(trade.payload).slice(0, 120));

  // 9. Client cannot reach the operator console
  const adminAsClient = await request(client, "/api/admin/transactions/");
  check("client → /api/admin/transactions/ is forbidden", adminAsClient.status === 403, `got ${adminAsClient.status}`);
  const adminPageAsClient = await request(client, "/admin/");
  check("client → /admin/ redirects away", adminPageAsClient.status >= 300 && adminPageAsClient.status < 400, `got ${adminPageAsClient.status}`);

  // 10. Operator approval moves money through the documented path
  if (adminEmail && adminPassword) {
    console.log("\nOperator approval");
    const login = await request(operator, "/api/auth/login/", { method: "POST", body: { email: adminEmail, password: adminPassword } });
    check("operator can sign in", login.status === 200, `got ${login.status}`);

    for (const path of ["/admin/", "/admin/funding/", "/admin/integrations/", "/admin/deposit-details/"]) {
      const res = await request(operator, path);
      check(`GET ${path} → 200`, res.status === 200, `got ${res.status}`);
    }

    const queue = await request(operator, "/api/admin/transactions/");
    const queued = (queue.payload.transactions || []).find((t) => t.id === transactionId);
    check("operator sees the pending deposit", Boolean(queued));

    const approve = await request(operator, "/api/admin/transactions/", { method: "PATCH", body: { id: transactionId, status: "completed" } });
    check("operator approval → 200", approve.status === 200, JSON.stringify(approve.payload).slice(0, 160));

    const afterMe = await request(client, "/api/auth/me/");
    check("client balance credited 1500.00", Number(afterMe.payload.user?.balance) === 1500, afterMe.payload.user?.balance);

    const ledger = await request(client, "/api/user/transactions/");
    const completed = (ledger.payload.transactions || []).find((t) => t.id === transactionId);
    check("ledger row is completed", completed?.status === "completed", completed?.status);

    // Double approval must be idempotent, not double-credit.
    await request(operator, "/api/admin/transactions/", { method: "PATCH", body: { id: transactionId, status: "completed" } });
    const twice = await request(client, "/api/auth/me/");
    check("re-approval does not double-credit", Number(twice.payload.user?.balance) === 1500, twice.payload.user?.balance);

    // Withdrawal within balance is accepted and stays pending.
    const withdraw = await request(client, "/api/user/transactions/", {
      method: "POST",
      body: { type: "withdrawal", amount: 500, currency: "USD", method: method.key, details: "Preview bank 0123456789" },
    });
    check("withdrawal within balance → 201", withdraw.status === 201, JSON.stringify(withdraw.payload).slice(0, 160));
    const afterWithdraw = await request(client, "/api/auth/me/");
    check("pending withdrawal does not move the balance yet", Number(afterWithdraw.payload.user?.balance) === 1500, afterWithdraw.payload.user?.balance);
  } else {
    console.log("\nOperator approval\n  skipped (set SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD)");
  }

  // 11. Sign-out really revokes
  console.log("\nSession revocation");
  const logout = await request(client, "/api/auth/logout/", { method: "POST" });
  check("POST /api/auth/logout/ → 200", logout.status === 200, `got ${logout.status}`);
  const afterLogout = await request(client, "/api/auth/me/");
  check("session is dead after sign-out", afterLogout.status === 401, `got ${afterLogout.status}`);

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) {
    console.log("Failures:\n" + failures.map((f) => `  - ${f}`).join("\n"));
    process.exit(1);
  }
  if (dedicatedEmail) console.log(`\nTest account: ${dedicatedEmail} (dedicated)`);
  else console.log(`\nTest account: ${email}`);
  if (registeredUser?.id) console.log(`User id: ${registeredUser.id}`);
}

main().catch((error) => {
  console.error("Journey crashed:", error);
  process.exit(1);
});
