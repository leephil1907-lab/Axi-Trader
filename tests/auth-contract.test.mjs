import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("registration never issues a session before the second factor", () => {
  const route = read("src/app/api/auth/register/route.ts");
  // A password alone must not mint the session cookie.
  assert.doesNotMatch(route, /setSessionCookie\(/, "register must not set the session cookie");
  assert.match(route, /setPendingCookie\(/, "register must hand back a pending, non-authorising cookie");
  assert.match(route, /purpose: "signup_mfa"/);
  assert.match(route, /status: 201/);
  // The pending session is created already revoked, so every route rejects it.
  assert.match(route, /revokedAt: new Date\(\)/);
});

test("sign-in requires a second factor whenever one is enabled", () => {
  const route = read("src/app/api/auth/login/route.ts");
  assert.match(route, /if \(user\.mfaEnabled && !trusted\)/, "MFA must be enforced server-side");
  assert.match(route, /isTrustedDevice\(/, "known devices are the only MFA bypass");
  // Generic wording, no account enumeration from the credentials step.
  assert.match(route, /Email or password is incorrect/);
  assert.doesNotMatch(route, /No account (found|exists)/i);
  // Lockout is real and applies even to a correct password.
  assert.match(route, /registerFailedLogin\(/);
  assert.match(route, /status: 423/);
});

test("MFA verification accepts exactly one factor and burns the challenge", () => {
  const route = read("src/app/api/auth/mfa/verify/route.ts");
  assert.match(route, /constantTimeEqual\(/);
  assert.match(route, /consumedAt: new Date\(\)/, "a used code must be marked consumed");
  assert.match(route, /status: 400/);
  assert.match(route, /setSessionCookie\(/, "the real session is issued only after verification");
  assert.match(route, /hashToken\(pendingToken\)/, "the pending credential must be looked up, not trusted");
  assert.match(route, /decryptSecret\(/);
  assert.match(route, /mfaRecoveryCode\.findMany\("?|mfaRecoveryCode\.findMany\(/);
});

test("TOTP is a real RFC 6238 implementation, stored encrypted", () => {
  const mfa = read("src/lib/mfa.ts");
  // Standard HOTP/TOTP construction: HMAC-SHA1 over a 64-bit counter, dynamic
  // truncation, then the 30-second time step with a one-step drift window.
  assert.match(mfa, /createHmac\("sha1"/);
  assert.match(mfa, /writeBigUInt64BE/);
  assert.match(mfa, /Math\.floor\(now \/ 30_000\)/);
  assert.match(mfa, /createCipheriv\("aes-256-gcm"/);
  // The otpauth:// URI is only ever built from a freshly generated secret.
  assert.match(mfa, /export function totpUri/);
  assert.doesNotMatch(mfa, /secret\s*=\s*"[A-Z2-7]{16,}"/, "no hard-coded TOTP secret");
});

test("passwords are hashed with bcrypt and the policy is enforced server-side", () => {
  const auth = read("src/lib/auth.ts");
  const register = read("src/app/api/auth/register/route.ts");
  assert.match(auth, /bcrypt\.hash\(password, 12\)/);
  assert.match(register, /passwordIssues\(password\)/);
  assert.match(register, /acceptedTerms && .*acceptedPrivacy|!acceptedTerms \|\| !acceptedPrivacy/);
});

test("restricted jurisdictions are refused by the API, not only the UI", () => {
  const register = read("src/app/api/auth/register/route.ts");
  assert.match(register, /isRestrictedCountry\(country\)/);
  assert.match(register, /code: "RESTRICTED_COUNTRY"/);
  assert.match(register, /status: 403/);
});

test("consent is recorded with a version, timestamp and IP", () => {
  const register = read("src/app/api/auth/register/route.ts");
  assert.match(register, /tx\.legalAcceptance\.create/);
  assert.match(register, /version: LEGAL_VERSIONS\[document\]/);
  assert.match(register, /ipAddress: ip\.slice/);
  // Marketing consent is separate and optional.
  assert.match(register, /marketingOptIn: marketing/);
});

test("funding is locked until identity is verified, in the API", () => {
  const route = read("src/app/api/user/transactions/route.ts");
  assert.match(route, /decoded\.kycStatus !== "verified"/);
  assert.match(route, /code: "KYC_REQUIRED"/);
  assert.match(route, /status: 403/);
});

test("the onboarding wizard validates age, vocabulary and suitability", () => {
  const route = read("src/app/api/onboarding/route.ts");
  assert.match(route, /code: "UNDERAGE"/);
  assert.match(route, /allowedAccountTypes\.includes/);
  assert.match(route, /knowledgeScore\(/);
  assert.match(route, /onboardingStatus: "kyc_pending"/);
});

test("deferring verification does not unlock funding", () => {
  const route = read("src/app/api/onboarding/verify-later/route.ts");
  assert.match(route, /verification_deferred/);
  assert.doesNotMatch(route, /kycStatus: "verified"/, "deferral must never approve an identity");
});

test("the preview OTP echo is opt-in and never live in a production config", () => {
  const helper = read("src/lib/otp-preview.ts");
  const endpoint = read("src/app/api/auth/mfa/dev-code/route.ts");
  assert.match(helper, /process\.env\.AUTH_PREVIEW_CODES === "1"/);
  assert.match(endpoint, /AUTH_PREVIEW_CODES !== "1"\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404 \}\)/);
  assert.match(endpoint, /PENDING_COOKIE/, "the code is only readable by the pending browser");
  // Tracked env files must not ship the switch on.
  for (const file of [".env.example"]) {
    assert.doesNotMatch(read(file), /AUTH_PREVIEW_CODES="1"/, `${file} must not enable preview codes`);
  }
});

test("sessions are revocable server-side, not just by clearing a cookie", () => {
  const session = read("src/lib/session.ts");
  assert.match(session, /revokedAt/);
  assert.match(session, /expiresAt\.getTime\(\) <= Date\.now\(\)/);
  assert.match(session, /revokeAllSessions/);
});

test("the login page offers every documented recovery path", () => {
  const page = read("src/app/login/page.tsx");
  assert.match(page, /Remember this device/);
  assert.match(page, /Forgot password\?/);
  assert.match(page, /Use a different account/);
  assert.match(page, /Backup code/);
  assert.match(page, /Authenticator app/);
});

test("the sign-up page is a four-step wizard with a visible progress state", () => {
  const page = read("src/app/register/page.tsx");
  assert.match(page, /\["Create account", "Secure account", "Profile", "Verification"\]/);
  assert.match(page, /Step \{step\} of 4/);
  assert.match(page, /strength/);
  // Country is chosen first, because it decides entity and products.
  assert.match(page, /Country of residence/);
  // The picker is a shared component: it renders the full ISO list, marks
  // restricted jurisdictions instead of hiding them, and is what every country
  // chooser on the site uses.
  const picker = read("src/components/CountrySelect.tsx");
  assert.match(picker, /Unavailable/, "restricted countries are marked, not hidden");
  assert.match(picker, /COUNTRIES/, "the picker reads the shared country dataset");
  const data = read("src/lib/countries-data.ts");
  assert.match(data, /dial: string/, "each country carries a dialling code");
  assert.ok((data.match(/code: "/g) ?? []).length >= 240, "the list is the full ISO set, not a sample");
});

test("password reset cannot complete without the second factor", () => {
  const route = read("src/app/api/auth/reset-password/route.ts");
  // Stage-gated: only a ticket advanced to mfa_ok may set a password.
  assert.match(route, /ticket\.stage !== "mfa_ok"/);
  assert.match(route, /stage: "mfa_ok"/);
  assert.match(route, /action === "verify-mfa"/);
  // Authenticator, backup code and step-up code are all verifiable.
  assert.match(route, /verifyTotp\(/);
  assert.match(route, /mfaRecoveryCode\.findMany/);
  // A reset signs out everything and forgets every device.
  assert.match(route, /revokeAllSessions\(/);
  assert.match(route, /revokeTrustedDevices\(/);
  // The ticket is server-signed and httpOnly, not readable by scripts.
  const ticket = read("src/lib/password-reset-ticket.ts");
  assert.match(ticket, /createHmac\("sha256"/);
  assert.match(ticket, /timingSafeEqual/);
  assert.match(ticket, /httpOnly: true/);
  // A successful reset also clears a brute-force lockout.
  assert.match(route, /failedLoginCount: 0, lockedUntil: null/);
});

test("the reset start page cannot be used to enumerate accounts", () => {
  const route = read("src/app/api/auth/forgot-password/route.ts");
  assert.match(route, /GENERIC_OK/);
  assert.match(route, /if \(!user \|\| user\.status !== "active"\) return NextResponse\.json\(GENERIC_OK\)/);
  assert.doesNotMatch(route, /EMAIL_TAKEN|email_not_found|NO_ACCOUNT/);
  // The reset page states it, so the copy stays honest if the behaviour changes.
  const page = read("src/app/forgot-password/page.tsx");
  assert.match(page, /never reveal whether an email has an account/);
});

test("the reset pages are a three-stage flow with visible progress", () => {
  const page = read("src/app/reset-password/page.tsx");
  assert.match(page, /\["Email code", "Second factor", "New password"\]/);
  assert.match(page, /Backup code/);
  assert.match(page, /Authenticator app/);
  assert.match(page, /strength/);
});
