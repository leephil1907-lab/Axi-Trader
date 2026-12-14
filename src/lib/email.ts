import { buildEmail, type EmailSpec } from "@/lib/email-templates";

const RESEND_API_URL = "https://api.resend.com/emails";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] || char);
}

/**
 * Absolute base URL for anything sent outside the browser: email links, the
 * logo image, callback URLs.
 *
 * A localhost value is treated as *absent*. That is not pedantry: a deployment
 * that carries NEXT_PUBLIC_APP_URL=http://localhost:3000 (copied from .env.example)
 * sends customers a sign-in link to their own machine, and Gmail/spam filters
 * flag every image for mismatching the sending domain. Resend's own delivery
 * insights reported exactly that on this project.
 *
 * The fallbacks are all hostnames the request actually arrived on, so a link can
 * never point at a host this deployment does not serve.
 */
function isUsableHost(value: string): boolean {
  if (!value) return false;
  let host: string;
  try {
    host = new URL(value).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1") return false;
  if (host.endsWith(".local") || host.endsWith(".localhost")) return false;
  return true;
}

function publicBaseUrl(): string | null {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    // Vercel sets these itself; VERCEL_URL has no protocol.
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "",
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  ];
  for (const raw of candidates) {
    const value = (raw || "").trim().replace(/\/+$/, "");
    if (isUsableHost(value)) return value;
  }
  return null;
}

function optionalLink(label: string, path: string): string {
  const base = publicBaseUrl();
  return base ? button(label, `${base}${path}`) : "";
}

function button(label: string, href: string): string {
  return `<p style="margin:28px 0 8px"><a href="${escapeHtml(href)}" style="display:inline-block;background:#e4002e;color:#ffffff;text-decoration:none;font-weight:800;font-size:12px;letter-spacing:.13em;text-transform:uppercase;padding:15px 28px;border-radius:4px">${escapeHtml(label)}</a></p>`;
}

function detailTable(rows: Array<[string, string]>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f9f9;border:1px solid #eeebe6;border-radius:6px;margin:24px 0;overflow:hidden">${rows.map(([label, value]) => `<tr><td style="padding:13px 16px;border-bottom:1px solid #eeebe6;color:#6d6d6f;font-size:12px">${escapeHtml(label)}</td><td style="padding:13px 16px;border-bottom:1px solid #eeebe6;text-align:right;font-weight:700;font-size:13px;color:#090a0d">${escapeHtml(value)}</td></tr>`).join("")}</table>`;
}

/**
 * Addresses that can never receive mail. Resend rejects placeholder domains, so
 * sending to them only produces a 422 and a log line. Skipping them keeps the
 * log honest about what was actually attempted.
 */
const UNDELIVERABLE = /@(example\.(com|org|net)|test\.(com|invalid)|localhost|invalid)$/i;

export async function sendEmail(options: { to: string; subject: string; html: string; text?: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn("Email not sent: RESEND_API_KEY or RESEND_FROM_EMAIL is not configured.");
    return false;
  }
  if (UNDELIVERABLE.test(options.to)) {
    console.info(`Email skipped: ${options.to} is a placeholder address and cannot receive mail.`);
    return false;
  }
  // A hard timeout matters here: on a network that blackholes the provider the
  // TCP connection opens and then stalls, so an unbounded fetch would hang the
  // request that triggered the mail (registration, MFA verification) for the
  // whole socket timeout. Failing after 8s keeps the caller responsive.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [options.to],
        subject: options.subject,
        html: options.html,
        // A multipart message with a text part is what the provider's own
        // deliverability report asks for, and it keeps the mail readable in
        // clients that refuse HTML.
        ...(options.text ? { text: options.text } : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error("Resend email failed:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    console.error(aborted ? "Resend email timed out after 8s." : "Resend email request failed:", aborted ? "" : error);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Preferred entry point: every message is rendered from the branded templates.
 *
 * `origin` should be the request's own origin when the mail is triggered by a
 * request. Without it, links fall back to configuration, which on a misconfigured
 * deployment is how customers end up with a localhost sign-in link.
 */
export async function sendBrandedEmail(
  to: string,
  spec: EmailSpec,
  subject: string,
  origin?: string | null,
): Promise<boolean> {
  const { html, text } = buildEmail(spec, subject, origin);
  return sendEmail({ to, subject, html, text });
}

type UserLike = { email: string; firstName?: string | null };

export async function sendWelcomeEmail(user: UserLike, context?: { platform?: string | null; server?: string | null; accountType?: string | null }) {
  const platform = context?.platform ? context.platform.toUpperCase() : null;
  // The platform server name is what a client types into MT4/MT5 to connect. It
  // is configuration (MT_SERVER_NAME), never invented here.
  const server = (process.env.MT_SERVER_NAME || "").trim() || null;
  const rows: Array<[string, string]> = [["Next step", "Finish your profile"], ["Verification", "Not started"]];
  if (context?.accountType) rows.unshift(["Account type", context.accountType]);
  if (platform) rows.push(["Platform", platform]);
  if (server) rows.push(["Server", server]);
  return sendBrandedEmail(user.email, {
    event: "welcome", eyebrow: "Account", title: "Welcome to AxiTrades",
    preheader: "Your account is open. Here is what to do next.",
    firstName: user.firstName,
    intro: server
      ? `Your trading account has been created. Sign in to finish your profile, then use the details below to sign in to ${platform || "MT5"}.`
      : "Your trading account has been created. Sign in to finish your profile, then verify your identity so funding and trading can be enabled.",
    rows,
    cta: { label: "Sign in and continue", path: "/login/" },
    note: "Deposits and withdrawals stay locked until your identity is verified. Nothing is credited automatically.",
  }, "Welcome to AxiTrades");
}

export async function sendVerifyEmailEmail(user: UserLike, code: string) {
  return sendBrandedEmail(user.email, {
    event: "verify_email", eyebrow: "Account", title: "Confirm your email",
    preheader: "Use this code to confirm your email address.",
    firstName: user.firstName, code,
    intro: "Enter this code to confirm your email address. It expires in 15 minutes and can only be used once.",
    cta: { label: "Confirm email", path: "/verify-email/" },
  }, "Confirm your email — AxiTrades");
}

export async function sendSignInEmail(user: UserLike, context: { time: string; approximateLocation?: string; device?: string }) {
  return sendBrandedEmail(user.email, {
    event: "sign_in", eyebrow: "Security", title: "New sign-in to your account",
    preheader: "We noticed a new sign-in to your AxiTrades account.",
    firstName: user.firstName,
    intro: "A new sign-in to your account was recorded. If this was you, no action is needed.",
    rows: [["Time", context.time], ...(context.approximateLocation ? [["Location", context.approximateLocation] as [string, string]] : []), ...(context.device ? [["Device", context.device] as [string, string]] : [])],
    cta: { label: "Review account security", path: "/dashboard/security/" },
    note: "If this was not you, change your password immediately and contact support.",
  }, "New sign-in — AxiTrades");
}

export async function sendPasswordChangedEmail(user: UserLike) {
  return sendBrandedEmail(user.email, {
    event: "password_changed", eyebrow: "Security", title: "Your password was changed",
    preheader: "Your AxiTrades password was changed.",
    firstName: user.firstName,
    intro: "The password for your account was changed. All other sessions can be revoked from your account security page.",
    cta: { label: "Review active sessions", path: "/dashboard/security/" },
    note: "If you did not make this change, contact support immediately — do not reuse the old password anywhere else.",
  }, "Your password was changed — AxiTrades");
}

export async function sendPasswordResetEmail(user: UserLike, code: string) {
  const link = `/reset-password/?email=${encodeURIComponent(user.email)}&code=${encodeURIComponent(code)}`;
  return sendBrandedEmail(user.email, {
    event: "password_reset", eyebrow: "Security", title: "Reset your password",
    preheader: "Use this link or code to choose a new password. It expires in 15 minutes.",
    firstName: user.firstName, code,
    intro: "Open the link and confirm the code shown here, or type it on the reset page. The code expires in 15 minutes and can only be used once.",
    // The time-limited link carries the code so a single tap starts the flow; the
    // code is also printed as a block for anyone opening the mail on another device.
    cta: { label: "Reset password", path: link },
    note: "A second factor is required before the password changes. If you did not request this, ignore this email — your password stays unchanged.",
  }, "Your password reset code — AxiTrades");
}

const TX_COPY = {
  deposit: { noun: "deposit", path: "/dashboard/funding/" },
  withdrawal: { noun: "withdrawal", path: "/dashboard/funding/" },
} as const;

export async function sendTransactionEmail(user: UserLike, kind: "deposit" | "withdrawal", status: "pending" | "completed" | "rejected", amount: string, currency: string, reason?: string, method?: string, origin?: string | null) {
  const copy = TX_COPY[kind];
  const noun = copy.noun;
  const title = status === "completed" ? `Your ${noun} is confirmed` : status === "rejected" ? `Your ${noun} was not completed` : `We received your ${noun} request`;
  const intro = status === "completed"
    ? `Your ${noun} has been verified and the transaction record has been updated.`
    : status === "rejected"
      ? `Your ${noun} was not completed. ${reason || "Review the transaction in your account or contact support."}`
      : `Your ${noun} request is recorded and held as pending until the payment or compliance review is completed.`;
  return sendBrandedEmail(user.email, {
    event: status === "completed" ? (kind === "deposit" ? "deposit_confirmed" : "withdrawal_paid") : status === "rejected" ? (kind === "deposit" ? "deposit_rejected" : "withdrawal_rejected") : (kind === "deposit" ? "deposit_pending" : "withdrawal_pending"),
    eyebrow: kind === "deposit" ? "Funding" : "Withdrawals", title,
    preheader: `${noun} update for your account.`,
    firstName: user.firstName, intro,
    rows: [["Amount", `${amount} ${currency}`], ...(method ? [["Method", method] as [string, string]] : []), ["Status", status === "completed" ? "Confirmed" : status === "rejected" ? "Not completed" : "Pending review"]],
    cta: { label: "View transaction", path: copy.path },
    note: status === "pending" ? "Your balance does not change until a reviewer verifies the payment." : undefined,
  }, `${noun[0].toUpperCase()}${noun.slice(1)} ${status === "completed" ? "confirmed" : status === "rejected" ? "update" : "received"} — AxiTrades`);
}

export async function sendDepositDetailsEmail(user: UserLike, method: string, details: string, expiresAt: string | null) {
  return sendBrandedEmail(user.email, {
    event: "deposit_details_issued", eyebrow: "Funding", title: "Your deposit details are ready",
    preheader: `Receiving details for your ${method} deposit.`,
    firstName: user.firstName,
    intro: `An administrator has issued the receiving details for your ${method} deposit request. Send exactly the amount you recorded, then keep your transaction reference.`,
    rows: [["Method", method], ["Details", details], ...(expiresAt ? [["Expires", expiresAt] as [string, string]] : [])],
    cta: { label: "Open deposit page", path: "/deposit/" },
    note: "These details expire. Never send funds to an address you received anywhere other than this email or your account.",
  }, "Your deposit details are ready — AxiTrades");
}

export async function sendKycSubmittedEmail(user: UserLike) {
  return sendBrandedEmail(user.email, {
    event: "kyc_submitted", eyebrow: "Verification", title: "Verification documents received",
    preheader: "Your verification submission is now pending review.",
    firstName: user.firstName,
    intro: "We received your verification documents. Your status is now pending review. You will be notified when a compliance decision is recorded.",
    rows: [["Status", "Pending review"]],
    cta: { label: "Review verification", path: "/dashboard/verification/" },
  }, "Verification documents received — AxiTrades");
}

export async function sendKycDecisionEmail(user: UserLike, status: "approved" | "rejected" | "pending", reason?: string) {
  const title = status === "approved" ? "Verification approved" : status === "rejected" ? "Verification update" : "Verification remains pending";
  const intro = status === "approved" ? "Your identity verification has been approved." : status === "rejected" ? `Your identity verification was not approved at this time. ${reason || "Review the requirements in your account and submit updated documents if requested."}` : "Your verification is still under review.";
  return sendBrandedEmail(user.email, {
    event: status === "approved" ? "kyc_approved" : status === "rejected" ? "kyc_rejected" : "kyc_submitted",
    eyebrow: "Verification", title, preheader: "An update is available for your verification.",
    firstName: user.firstName, intro,
    rows: [["Status", status === "approved" ? "Approved" : status === "rejected" ? "Not approved" : "Pending review"]],
    cta: { label: "Open account", path: "/dashboard/verification/" },
  }, `${title} — AxiTrades`);
}

export async function sendAccountRestrictedEmail(user: UserLike, reason: string) {
  return sendBrandedEmail(user.email, {
    event: "account_restricted", eyebrow: "Account", title: "Your account access has been limited",
    preheader: "Action may be required on your account.",
    firstName: user.firstName,
    intro: reason,
    cta: { label: "Contact support", path: "/contact/" },
  }, "Account access limited — AxiTrades");
}

export async function sendAdminNotification(
  title: string,
  preheader: string,
  intro: string,
  rows: Array<[string, string]>,
  ctaLabel = "Open admin dashboard",
  origin?: string | null,
): Promise<boolean> {
  const to = (process.env.ADMIN_NOTIFICATION_EMAIL || "").trim();
  if (!to) {
    console.warn("Admin notification skipped: ADMIN_NOTIFICATION_EMAIL is not configured.");
    return false;
  }
  return sendBrandedEmail(to, {
    event: "admin_notification", eyebrow: "Admin", title, preheader,
    intro, rows,
    cta: { label: ctaLabel, path: "/admin/" },
  }, `${title} — AxiTrades admin`, origin);
}

/**
 * The origin a request actually arrived on.
 *
 * Proxy headers are consulted in the order they become trustworthy: Vercel sets
 * x-forwarded-proto/host itself, so on that host they cannot be spoofed. On any
 * other host a forged x-forwarded-host would let an attacker decide where a
 * customer's sign-in link points, so the value is validated and anything that is
 * not a real hostname is discarded in favour of configuration.
 */
export function requestOrigin(req: Request): string | null {
  const header = (name: string) => req.headers.get(name)?.split(",")[0]?.trim() || "";
  const host = header("x-forwarded-host") || header("host");
  const proto = header("x-forwarded-proto") || (process.env.VERCEL ? "https" : "");
  if (!host) return null;
  // Reject anything that is not a plain host[:port] — no scheme, no path, no
  // userinfo — because it is being concatenated into a link.
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host)) return null;
  const candidate = proto ? `${proto}://${host}` : `https://${host}`;
  return isUsableHost(candidate) ? candidate : null;
}
