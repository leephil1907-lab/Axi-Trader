import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Public endpoint — LiveChatBot renders on both public pages (homepage, markets,
// helpcenter) and authenticated ones, so this intentionally does not require a
// login token. Keep it that way unless the widget is restricted to logged-in-only pages.
export async function POST(req: NextRequest) {
  try {
    // This endpoint spends third-party LLM credits with no login required, so it is
    // throttled per IP — an unthrottled public proxy is how key-burn happens.
    const forwarded = req.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const rl = await rateLimit("assistant-chat", ip, 20, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a moment before sending another." },
        {
          status: 429,
          headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) },
        },
      );
    }

    const { message } = await req.json();
    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "Missing 'message' string in body" }, { status: 400 });
    }
    if (message.length > 1000) {
      return NextResponse.json({ error: "Message too long (max 1000 characters)" }, { status: 400 });
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ reply: "Live chat assistant is not configured yet. Please try Help Center or contact support." });
    }
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content:
            "You are the AXI Trading assistant. Answer questions about platform features (markets, trading terminal, copy trading, wallet, deposits/withdrawals) clearly and briefly. Explain trading concepts (SL/TP, leverage, equity, margin) factually when asked. Never give personalized financial advice, never suggest specific trades, and never guarantee returns. If asked something outside platform support or general trading education, say you can only help with AXI Trading platform questions.",
        },
        { role: "user", content: message },
      ],
      temperature: 0.4,
      max_tokens: 400,
    });

    const reply = completion.choices[0]?.message?.content ?? "Sorry, I couldn't generate a response.";

    return NextResponse.json({ reply });
  } catch (err: any) {
    console.error("Assistant API error:", err);
    return NextResponse.json({ error: "Assistant request failed" }, { status: 500 });
  }
}
