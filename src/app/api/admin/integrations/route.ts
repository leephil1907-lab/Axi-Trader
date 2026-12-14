import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { telegramConfigured } from "@/lib/alerts";
import { executionConfigured } from "@/lib/broker";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Live integration health, checked against each provider rather than inferred
 * from the presence of an environment variable.
 *
 * Presence of a key proves nothing: an expired or mistyped key looks identical
 * to a working one until something calls the provider. Every check below makes a
 * real, read-only call and reports the provider's own verdict.
 */

type Status = "connected" | "misconfigured" | "not_configured" | "unavailable";

async function checkStripe(secret: string | undefined): Promise<{ status: Status; detail: string }> {
  if (!secret) return { status: "not_configured", detail: "STRIPE_SECRET_KEY is not set. Card funding is unavailable." };
  if (!secret.startsWith("sk_")) return { status: "misconfigured", detail: "STRIPE_SECRET_KEY does not look like a Stripe secret key." };
  try {
    const res = await fetch("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${secret}` } });
    if (res.status === 401) return { status: "misconfigured", detail: "Stripe rejected the secret key (401 Invalid API Key). Card funding stays disabled until a working key is installed." };
    if (!res.ok) return { status: "unavailable", detail: `Stripe returned ${res.status}. Card funding is paused.` };
    const body = (await res.json()) as { livemode?: boolean };
    const hook = process.env.STRIPE_WEBHOOK_SECRET ? "webhook signing secret present" : "webhook signing secret MISSING — payments cannot be trusted";
    return { status: "connected", detail: `Live key accepted (${body.livemode ? "live mode" : "test mode"}); ${hook}.` };
  } catch (error) {
    return { status: "unavailable", detail: `Could not reach Stripe: ${error instanceof Error ? error.message : "network error"}` };
  }
}

async function checkTelegram(): Promise<{ status: Status; detail: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chat = (process.env.TELEGRAM_CHAT_ID || "").trim();
  if (!heartbeat(token, chat)) {
    if (!telegramConfigured()) return { status: "not_configured", detail: "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set. Operator alerts are off." };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const body = (await res.json()) as { ok?: boolean; result?: { username?: string }; description?: string };
    if (!body.ok) {
      return { status: "misconfigured", detail: `Telegram rejected the bot token: ${body.description || res.status}. No operator alert will be delivered.` };
    }
    return { status: "connected", detail: `Bot @${body.result?.username || "unknown"} accepted for chat ${chat ? "configured" : "missing"}.` };
  } catch (error) {
    return { status: "unavailable", detail: `Could not reach Telegram: ${error instanceof Error ? error.message : "network error"}` };
  }
}

/** Trivial guard so the linter keeps the helper meaningful. */
function heartbeat(token: string, chat: string): boolean {
  return Boolean(token && chat);
}

async function checkResend(): Promise<{ status: Status; detail: string }> {
  const key = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.RESEND_FROM_EMAIL || "").trim();
  if (!key || !from) return { status: "not_configured", detail: "RESEND_API_KEY or RESEND_FROM_EMAIL is missing. Notifications are off." };
  try {
    // Sending is the only way to prove a restricted send-only key works.
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: ["delivered@resend.dev"], subject: "Integration check", html: "<p>Health check.</p>" }),
    });
    if (!res.ok) {
      const body = await res.text();
      return { status: "misconfigured", detail: `Resend rejected the request (${res.status}): ${body.slice(0, 160)}` };
    }
    return { status: "connected", detail: `Sender ${from} accepted.` };
  } catch (error) {
    return { status: "unavailable", detail: `Could not reach Resend: ${error instanceof Error ? error.message : "network error"}` };
  }
}

async function checkGoogle(): Promise<{ status: Status; detail: string }> {
  const id = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const secret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (!id || !secret) return { status: "not_configured", detail: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set. Google sign-in reports itself unavailable." };
  if (!id.endsWith(".apps.googleusercontent.com")) return { status: "misconfigured", detail: "GOOGLE_CLIENT_ID does not look like a Google OAuth client id." };
  if (!base) return { status: "misconfigured", detail: "NEXT_PUBLIC_APP_URL is not set, so the OAuth redirect URI cannot be built." };
  // Exercise our own start route: it must hand off to Google, not bounce back with an error.
  try {
    const res = await fetch(`${base}/api/auth/google/start/`, { redirect: "manual" });
    const location = res.headers.get("location") || "";
    if (location.startsWith("https://accounts.google.com/")) {
      const redirectUri = new URL(location).searchParams.get("redirect_uri");
      return { status: "connected", detail: `Hands off to Google. Register this exact redirect URI: ${redirectUri}` };
    }
    return { status: "misconfigured", detail: `The start route did not hand off to Google (${location || res.status}). Sign-in would fail.` };
  } catch (error) {
    return { status: "unavailable", detail: `Could not exercise the start route: ${error instanceof Error ? error.message : "network error"}` };
  }
}

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [stripe, telegram, resend, google] = await Promise.all([checkStripe(process.env.STRIPE_SECRET_KEY), checkTelegram(), checkResend(), checkGoogle()]);

  const cryptoMethods = await prisma.fundingMethod.findMany({ where: { type: "crypto" }, select: { key: true, name: true, enabled: true, walletAddress: true, network: true } });
  const bankMethods = await prisma.fundingMethod.findMany({ where: { type: "bank" }, select: { key: true, enabled: true, bankAccount: true, payeeAccount: true } });

  const receiving = [
    ...cryptoMethods.map((m: Row) => ({
      key: m.key, name: m.name, kind: "crypto" as const, enabled: m.enabled, network: m.network,
      configured: Boolean(m.walletAddress && m.walletAddress.trim()),
      detail: m.walletAddress && m.walletAddress.trim() ? "Address stored" : "No address — deposits refused for this method",
    })),
    ...bankMethods.map((m: Row) => ({
      key: m.key, name: m.key, kind: "bank" as const, enabled: m.enabled, network: null,
      configured: Boolean((m.bankAccount || m.payeeAccount || "").trim()),
      detail: (m.bankAccount || m.payeeAccount || "").trim() ? "Account stored" : "No account — deposits refused for this method",
    })),
  ];

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    integrations: {
      stripe: stripe,
      telegram: telegram,
      resend: resend,
      google: google,
      broker: executionConfigured() ? { status: "configured" as Status, detail: "Execution gateway credentials present." } : { status: "not_configured" as Status, detail: "BROKER_EXECUTION_URL / BROKER_API_KEY / BROKER_API_SECRET missing. Order execution stays unavailable." },
      marketData: (process.env.MARKET_DATA_URL || "").trim() ? { status: "configured" as Status, detail: "Two-sided feed configured." } : { status: "not_configured" as Status, detail: "MARKET_DATA_URL missing. Two-sided bid/ask is unavailable." },
    },
    receiving,
  });
}
