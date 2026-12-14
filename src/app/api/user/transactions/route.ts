import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";
import { sendTransactionEmail, sendAdminNotification, requestOrigin } from "@/lib/email";
import { alertOperators } from "@/lib/alerts";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

async function auth(req: NextRequest) {
  const user = await getAccountUser(req);
  return user ? { userId: user.id, role: user.role, kycStatus: user.kycStatus } : null;
}

export async function POST(req: NextRequest) {
  try {
    const decoded = await auth(req);
    if (!decoded) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    // Funding is a regulated activity: money may only move for an identity that
    // has been verified. This is enforced here rather than in the UI, because a
    // disabled button is not a control. The account can still browse, trade on
    // demo state and complete verification; it simply cannot deposit or withdraw.
    if (decoded.kycStatus !== "verified") {
      await writeAuditLog({
        actorUserId: decoded.userId, action: "funding.blocked_unverified", resource: "transaction",
        outcome: "denied", ipAddress: (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "unknown",
        userAgent: req.headers.get("user-agent"), metadata: { kycStatus: decoded.kycStatus },
      });
      return NextResponse.json(
        {
          error: "Verify your identity before funding your account. Approval usually takes minutes, and never more than two business days.",
          code: "KYC_REQUIRED",
          kycStatus: decoded.kycStatus,
          verifyUrl: "/verify/",
        },
        { status: 403 },
      );
    }

    const rl = await rateLimit("user-transactions", decoded.userId, 20, 60 * 60_000);
    if (!rl.allowed) return NextResponse.json({ error: "Too many funding requests. Try again later." }, { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } });

    const body = await req.json();
    const type = body.type;
    const numericAmount = Number(body.amount);
    const normalizedCurrency = String(body.currency || "").trim().toUpperCase();
    const normalizedMethod = String(body.method || "").trim().toLowerCase();
    const promoCode = typeof body.promoCode === "string" ? body.promoCode.trim().slice(0, 64) : "";
    if (!["deposit", "withdrawal"].includes(type)) return NextResponse.json({ error: "Invalid transaction type" }, { status: 400 });
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 100000000) return NextResponse.json({ error: "Invalid transaction amount" }, { status: 400 });
    if (Math.round(numericAmount * 100) !== numericAmount * 100) return NextResponse.json({ error: "Amount may contain at most 2 decimal places" }, { status: 400 });
    if (!normalizedCurrency || !/^[A-Z]{3}$/.test(normalizedCurrency) || !normalizedMethod || !/^[a-z0-9._-]{2,80}$/.test(normalizedMethod)) return NextResponse.json({ error: "Currency and payment method are invalid" }, { status: 400 });

    let paymentDetails: string | undefined;
    let fundingMethod: any = null;
    // Both deposits and withdrawals must reference a real, enabled funding
    // method. Arbitrary method strings are never accepted.
    fundingMethod = await prisma.fundingMethod.findFirst({ where: { key: normalizedMethod, enabled: true } });
    if (!fundingMethod) return NextResponse.json({ error: "This funding method is currently unavailable" }, { status: 409 });
    // A deposit is only acceptable when the deployment can actually give the
    // client somewhere to send money: crypto needs a configured receiving
    // address, bank needs an account number, card needs Stripe. "Enabled" on
    // its own is not enough, and a placeholder is not an address.
    if (type === "deposit" && !fundingMethod.detailsOnRequest) {
      const hasReceivingAccount =
        fundingMethod.type === "crypto" ? Boolean(fundingMethod.walletAddress && fundingMethod.walletAddress.trim()) :
        fundingMethod.type === "bank" ? Boolean((fundingMethod.bankAccount || fundingMethod.payeeAccount || "").trim()) :
        fundingMethod.type === "card" ? Boolean(fundingMethod.stripeEnabled) :
        false;
      if (!hasReceivingAccount) {
        return NextResponse.json({
          error: "This funding method has no receiving account configured. Contact support — do not send funds to any address shown elsewhere.",
        }, { status: 409 });
      }
    }
    if (type === "deposit") {
      if (fundingMethod.minAmount !== null && numericAmount < fundingMethod.minAmount) return NextResponse.json({ error: `Minimum amount is ${fundingMethod.minAmount} ${normalizedCurrency}` }, { status: 400 });
      if (fundingMethod.maxAmount !== null && numericAmount > fundingMethod.maxAmount) return NextResponse.json({ error: `Maximum amount is ${fundingMethod.maxAmount} ${normalizedCurrency}` }, { status: 400 });
      paymentDetails = JSON.stringify({ fundingMethodId: fundingMethod.id, name: fundingMethod.name, type: fundingMethod.type, asset: fundingMethod.asset, network: fundingMethod.network, walletAddress: fundingMethod.walletAddress, bankName: fundingMethod.bankName, bankAccountName: fundingMethod.bankAccountName, bankAccount: fundingMethod.bankAccount, bankRouting: fundingMethod.bankRouting, bankSwift: fundingMethod.bankSwift, payeeName: fundingMethod.payeeName, payeeAccount: fundingMethod.payeeAccount, instructions: fundingMethod.instructions });
    } else {
      // Withdrawals stay pending until admin review. The destination supplied
      // by the user is recorded verbatim (capped) for the reviewer.
      const destination = typeof body.details === "string" ? body.details.trim().slice(0, 500) : "";
      if (!destination) return NextResponse.json({ error: "Destination details are required" }, { status: 400 });

      // Reject over-withdrawals at submission time. Pending withdrawals are
      // already committed to future payouts, so they reduce what is available
      // (otherwise a user could queue unlimited requests against one balance).
      const withdrawer = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { balance: true } });
      const pending = await prisma.transaction.aggregate({
        where: { userId: decoded.userId, type: "withdrawal", status: { in: ["pending", "paid"] } },
        _sum: { amount: true },
      });
      const committed = Number(pending._sum.amount || 0);
      const available = Math.max(0, Number(withdrawer?.balance || 0) - committed);
      if (numericAmount > available + 1e-9) {
        return NextResponse.json(
          { error: `Withdrawal exceeds your available balance of ${available.toFixed(2)} ${normalizedCurrency}.` },
          { status: 409 },
        );
      }
      paymentDetails = JSON.stringify({ fundingMethodId: fundingMethod.id, name: fundingMethod.name, type: fundingMethod.type, destination });
    }

    let promotionEnrollmentId: string | undefined;
    if (type === "deposit" && promoCode) {
      const code = promoCode.toUpperCase();
      const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { country: true, accountType: true, currency: true } });
      const promotion = await prisma.promotion.findUnique({ where: { code } });
      if (!user || !promotion) return NextResponse.json({ error: "Promo code is invalid" }, { status: 404 });
      const now = new Date();
      if (!promotion.active || promotion.startsAt > now || (promotion.endsAt && promotion.endsAt < now)) return NextResponse.json({ error: "Promotion is not active" }, { status: 409 });
      if (promotion.currency.toUpperCase() !== normalizedCurrency) return NextResponse.json({ error: "Deposit currency does not match the promotion" }, { status: 400 });
      const countries = (promotion.eligibleCountries || "").split(",").map((v: string) => v.trim().toLowerCase()).filter(Boolean);
      if (countries.length && !countries.includes((user.country || "").trim().toLowerCase())) return NextResponse.json({ error: "You are not eligible for this promotion" }, { status: 403 });
      const accounts = (promotion.eligibleAccountTypes || "").split(",").map((v: string) => v.trim().toLowerCase()).filter(Boolean);
      if (accounts.length && !accounts.includes(user.accountType.toLowerCase())) return NextResponse.json({ error: "Your account type is not eligible" }, { status: 403 });
      if (numericAmount < promotion.minDeposit) return NextResponse.json({ error: `Minimum qualifying deposit is ${promotion.minDeposit} ${promotion.currency}` }, { status: 400 });
      const enrollment = await prisma.promotionEnrollment.findUnique({ where: { userId_promotionId: { userId: decoded.userId, promotionId: promotion.id } } });
      if (!enrollment || enrollment.status !== "active") return NextResponse.json({ error: "Activate this promo code before depositing" }, { status: 409 });
      if (enrollment.expiresAt && enrollment.expiresAt < now) return NextResponse.json({ error: "Promotion has expired" }, { status: 409 });
      if (enrollment.qualifyingDepositId) return NextResponse.json({ error: "This promotion already has a qualifying deposit" }, { status: 409 });
      promotionEnrollmentId = enrollment.id;
    }

    // --- Crypto deposits -------------------------------------------------
    // A crypto deposit is a client declaration, not a confirmation. We record the
    // sending wallet and transaction hash so a reviewer has something to verify
    // against the wallet/explorer. Nothing is credited from these fields, and a
    // hash already attached to another funding record is refused so one transfer
    // cannot be claimed twice.
    let senderAddress: string | null = null;
    let txHash: string | null = null;
    let instructionsExpireAt: Date | null = null;

    if (type === "deposit" && fundingMethod.type === "crypto") {
      const rawHash = typeof body.txHash === "string" ? body.txHash.trim() : "";
      const rawSender = typeof body.senderAddress === "string" ? body.senderAddress.trim() : "";

      if (rawHash) {
        // Shape only — we cannot verify settlement without a configured provider.
        if (!/^(0x[0-9a-fA-F]{64}|[0-9a-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{43,88})$/.test(rawHash)) {
          return NextResponse.json({ error: "That transaction hash does not look valid for any supported network." }, { status: 400 });
        }
        const claimed = await prisma.transaction.findFirst({
          where: { txHash: rawHash },
          select: { id: true, userId: true },
        });
        if (claimed) {
          return NextResponse.json(
            { error: "This transaction hash has already been submitted for a funding request." },
            { status: 409 },
          );
        }
        txHash = rawHash;
      }
      if (rawSender) {
        if (rawSender.length < 26 || rawSender.length > 128 || /\s/.test(rawSender)) {
          return NextResponse.json({ error: "The sending wallet address is not a valid address format." }, { status: 400 });
        }
        senderAddress = rawSender;
      }
      // Issued deposit details stay valid for a bounded window so a stale address
      // is never presented as current.
      const ttlHours = Number(process.env.DEPOSIT_INSTRUCTIONS_TTL_HOURS || 24);
      instructionsExpireAt = new Date(Date.now() + (Number.isFinite(ttlHours) && ttlHours > 0 ? ttlHours : 24) * 3600_000);
    }

    const tx = await prisma.transaction.create({ data: { userId: decoded.userId, type, amount: numericAmount, currency: normalizedCurrency, method: normalizedMethod, status: "pending", promotionEnrollmentId, paymentDetails, senderAddress, txHash, instructionsExpireAt } });
    await writeAuditLog({ actorUserId: decoded.userId, action: `transaction.${type}.submitted`, resource: "transaction", resourceId: tx.id, ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"), userAgent: req.headers.get("user-agent"), requestId: req.headers.get("x-request-id"), metadata: { amount: numericAmount, currency: normalizedCurrency, method: normalizedMethod, cryptoDeclared: Boolean(txHash), senderProvided: Boolean(senderAddress) } });
    const accountUser = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { email: true, firstName: true, name: true } });
    // The request's own origin is passed through so the email link points at the
    // deployment that served the request, never at configuration that may still
    // say localhost.
    const origin = requestOrigin(req);
    if (accountUser) void sendTransactionEmail(accountUser, type, "pending", numericAmount.toFixed(2), normalizedCurrency, undefined, undefined, origin);
    // Every funding/withdrawal request lands in the admin's inbox with the
    // user's details so nothing waits silently for review.
    void alertOperators(type === "deposit" ? "New funding request" : "New withdrawal request", [
      ["Client", `${accountUser?.email || decoded.userId}`],
      ["Amount", `${numericAmount.toFixed(2)} ${normalizedCurrency}`],
      ["Method", fundingMethod.name],
      ["Transaction", tx.id],
    ]);
    void sendAdminNotification(
      type === "deposit" ? `New funding request — ${numericAmount.toFixed(2)} ${normalizedCurrency}` : `New withdrawal request — ${numericAmount.toFixed(2)} ${normalizedCurrency}`,
      type === "deposit" ? "A customer submitted a funding request." : "A customer requested a withdrawal.",
      type === "deposit"
        ? "A customer says they have paid (or is about to pay) through the method below. Verify the money arrived, then approve the transaction in the admin dashboard to credit their balance."
        : "A customer requested a payout. Verify and process it, then approve the transaction in the admin dashboard.",
      [
        ["User", `${accountUser?.name || accountUser?.firstName || "—"} (${accountUser?.email || decoded.userId})`],
        ["Amount", `${numericAmount.toFixed(2)} ${normalizedCurrency}`],
        ["Method", `${fundingMethod.name} (${normalizedMethod})`],
        ["Transaction ID", tx.id],
      ],
      "Open admin dashboard",
      origin,
    );

    if (type === "deposit" && fundingMethod?.type === "card" && fundingMethod.stripeEnabled) {
      if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
      try {
        const session = await stripe.checkout.sessions.create({ mode: "payment", payment_method_types: ["card"], line_items: [{ price_data: { currency: normalizedCurrency.toLowerCase(), product_data: { name: "AxiTrades account funding" }, unit_amount: Math.round(numericAmount * 100) }, quantity: 1 }], metadata: { transactionId: tx.id, userId: decoded.userId }, success_url: `${origin}/deposit/?payment=success`, cancel_url: `${origin}/deposit/?payment=cancelled` });
        await prisma.transaction.update({ where: { id: tx.id }, data: { paymentReference: session.id } });
        return NextResponse.json({ transaction: { ...tx, paymentReference: session.id }, url: session.url }, { status: 201 });
      } catch (stripeError) {
        await prisma.transaction.update({ where: { id: tx.id }, data: { status: "rejected", rejectionReason: "Unable to initialize Stripe checkout" } });
        await writeAuditLog({ actorUserId: decoded.userId, action: "transaction.deposit.rejected", resource: "transaction", resourceId: tx.id, outcome: "failure", metadata: { reason: "stripe_checkout_initialization_failed" } });
        if (accountUser) void sendTransactionEmail(accountUser, "deposit", "rejected", numericAmount.toFixed(2), normalizedCurrency, "Unable to initialize the card payment session.");
        console.error("Stripe checkout initialization error", stripeError);
        return NextResponse.json({ error: "Unable to start card payment" }, { status: 502 });
      }
    }
    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (error) { console.error("User transaction create error", error); return NextResponse.json({ error: "Failed to create transaction" }, { status: 500 }); }
}

export async function GET(req: NextRequest) {
  try {
    const decoded = await auth(req);
    if (!decoded) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const transactions = await prisma.transaction.findMany({ where: { userId: decoded.userId }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ transactions });
  } catch (error) { console.error("User transaction list error", error); return NextResponse.json({ error: "Failed to fetch transactions" }, { status: 500 }); }
}
