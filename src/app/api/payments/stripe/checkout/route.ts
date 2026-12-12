import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import Stripe from "stripe";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  try {
    const { amount, currency = "USD", methodKey } = await req.json();
    const value = Number(amount); const cur = String(currency).toLowerCase();
    if (!Number.isFinite(value) || value <= 0 || !/^[a-z]{3}$/.test(cur)) return NextResponse.json({ error: "Invalid amount or currency" }, { status: 400 });
    const method = await prisma.fundingMethod.findFirst({ where: { key: String(methodKey || "card"), enabled: true, type: "card", stripeEnabled: true } });
    if (!method) return NextResponse.json({ error: "Stripe card funding is currently unavailable" }, { status: 409 });
    if (method.minAmount !== null && value < method.minAmount) return NextResponse.json({ error: `Minimum amount is ${method.minAmount} ${cur.toUpperCase()}` }, { status: 400 });
    if (method.maxAmount !== null && value > method.maxAmount) return NextResponse.json({ error: `Maximum amount is ${method.maxAmount} ${cur.toUpperCase()}` }, { status: 400 });
    const stripe = new Stripe(secret);
    const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

    // Create the Stripe session FIRST. A pending deposit is only recorded once the
    // provider has actually opened a checkout, so a failed call never leaves a
    // phantom transaction in the review queue for an operator to chase.
    // A client-generated reference lets the session carry the matching key from the
    // outset. We never rewrite a live checkout session after it is created.
    const reference = `axi_${randomBytes(16).toString("hex")}`;
    let session;
    try {
      session = await stripe.checkout.sessions.create({ mode: "payment", payment_method_types: ["card"], line_items: [{ price_data: { currency: cur, product_data: { name: "AxiTrades account funding" }, unit_amount: Math.round(value * 100) }, quantity: 1 }], metadata: { userId: account.id, transactionRef: reference }, success_url: `${origin}/deposit/?payment=success`, cancel_url: `${origin}/deposit/?payment=cancelled` });
    } catch (providerError) {
      console.error("Stripe session creation failed:", providerError instanceof Error ? providerError.message : providerError);
      return NextResponse.json({ error: "The card provider rejected this checkout. No payment was taken and nothing was recorded. Try again later or use another method." }, { status: 502 });
    }
    if (!session?.url) {
      return NextResponse.json({ error: "The card provider did not return a checkout link. No payment was taken." }, { status: 502 });
    }

    const tx = await prisma.transaction.create({ data: { userId: account.id, type: "deposit", amount: value, currency: cur.toUpperCase(), method: method.key, status: "pending", paymentReference: reference, paymentDetails: JSON.stringify({ fundingMethodId: method.id, name: method.name, provider: "stripe", stripeSessionId: session.id }) } });
    return NextResponse.json({ url: session.url, transactionId: tx.id });
  } catch (error) { console.error("Stripe checkout error", error); return NextResponse.json({ error: "Unable to start Stripe checkout" }, { status: 500 }); }
}
