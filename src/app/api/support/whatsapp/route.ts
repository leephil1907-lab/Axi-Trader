import { NextResponse } from "next/server";

/**
 * Resolves the WhatsApp destination at click time.
 *
 * The number is deliberately kept out of the rendered page: no anchor href, no
 * data attribute, no inline JSON. A visitor (or a scraper) sees an icon; the
 * redirect only happens after a real click on our own origin.
 */
export async function GET() {
  const raw = (process.env.WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");
  if (raw.length < 8) {
    return NextResponse.json({ error: "WhatsApp support is not configured." }, { status: 503 });
  }
  return NextResponse.redirect(`https://wa.me/${raw}`, 302);
}
