/**
 * Operator alert channel (Telegram).
 *
 * Used for the same privileged events that trigger admin email: a new deposit or
 * withdrawal awaiting review, a KYC submission, a deposit-detail request. Alerts
 * are operational only — they never approve, credit or release anything. A failed
 * send is logged and never blocks the request that produced it.
 *
 * If TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are absent the channel reports itself
 * as unconfigured and sends nothing.
 */

const API = "https://api.telegram.org";

export function telegramConfigured(): boolean {
  return Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim() && (process.env.TELEGRAM_CHAT_ID || "").trim());
}

function escapeMarkdown(value: string): string {
  return String(value ?? "").replace(/([_*[\]()~`>#+\-=|{}.!])/g, "\\$1");
}

export async function sendTelegram(lines: string[]): Promise<{ ok: boolean; error?: string }> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  if (!token || !chatId) {
    return { ok: false, error: "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured" };
  }
  const text = lines.map((line) => escapeMarkdown(line)).join("\n");
  try {
    const response = await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "MarkdownV2", disable_web_page_preview: true }),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("Telegram alert failed:", response.status, body.slice(0, 300));
      // A rejected token is a configuration fault worth surfacing verbatim.
      const hint = response.status === 401 ? "Telegram rejected the bot token (401 Unauthorized)" : `Telegram returned ${response.status}`;
      return { ok: false, error: hint };
    }
    return { ok: true };
  } catch (error) {
    console.error("Telegram alert request failed:", error);
    return { ok: false, error: "Telegram request failed" };
  }
}

/** Convenience wrapper for an operational event. Never throws. */
export async function alertOperators(title: string, rows: Array<[string, string]>): Promise<void> {
  if (!telegramConfigured()) return;
  const lines = [`*${title}*`, "", ...rows.map(([label, value]) => `• ${label}: ${value}`)];
  try {
    const result = await sendTelegram(lines);
    if (!result.ok) console.warn("Operator alert not delivered:", result.error);
  } catch (error) {
    console.error("Operator alert error:", error);
  }
}

/**
 * Support channels.
 *
 * The WhatsApp number is deliberately never rendered as text. A link carries it,
 * and the UI shows an icon and a label, so the number is not scraped off the page
 * or printed into marketing copy. It reads from the environment so the number can
 * be rotated without a code change.
 */
export function whatsappConfigured(): boolean {
  return (process.env.WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "").length >= 8;
}

export function supportEmail(): string | null {
  return (process.env.SUPPORT_EMAIL || "").trim() || null;
}

export function adminEmail(): string | null {
  return (process.env.ADMIN_EMAIL || "").trim() || null;
}
