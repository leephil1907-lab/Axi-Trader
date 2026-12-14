import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { AGE_MIN, ageFrom, allowedAccountTypes, allowedPlatforms, allowedCurrencies, knowledgeScore } from "@/lib/onboarding";

export const dynamic = "force-dynamic";

/** Everything the onboarding wizard renders for the signed-in applicant. */
export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [profile, legal, documents, user] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: account.id } }),
    prisma.legalAcceptance.findMany({ where: { userId: account.id }, select: { document: true, version: true, acceptedAt: true } }),
    prisma.kycDocument.findMany({
      where: { userId: account.id },
      orderBy: { submittedAt: "desc" },
      select: { id: true, type: true, status: true, fileName: true, submittedAt: true, rejectionReason: true },
    }),
    prisma.user.findUnique({
      where: { id: account.id },
      select: { onboardingStatus: true, onboardingStep: true, kycStatus: true, emailVerifiedAt: true, mfaEnabled: true, phone: true, country: true },
    }),
  ]);

  return NextResponse.json({
    status: user?.onboardingStatus || "profile_pending",
    step: user?.onboardingStep ?? 3,
    kycStatus: user?.kycStatus || account.kycStatus,
    emailVerified: Boolean(user?.emailVerifiedAt),
    mfaEnabled: Boolean(user?.mfaEnabled),
    phone: user?.phone || null,
    country: user?.country || null,
    profile: profile
      ? {
          dateOfBirth: profile.dateOfBirth?.toISOString().slice(0, 10) ?? null,
          nationality: profile.nationality,
          addressLine1: profile.addressLine1,
          addressLine2: profile.addressLine2,
          city: profile.city,
          postcode: profile.postcode,
          employmentStatus: profile.employmentStatus,
          sourceOfFunds: profile.sourceOfFunds,
          annualIncome: profile.annualIncome,
          tradingExperience: profile.tradingExperience,
          knowledgeScore: profile.knowledgeScore,
          accountType: profile.accountType,
          platform: profile.platform,
          baseCurrency: profile.baseCurrency,
          completedAt: profile.completedAt,
        }
      : null,
    legal,
    documents,
  });
}

/**
 * Step 3: profile & suitability, submitted in one call from the wizard's review
 * screen. Validated server-side: age, controlled vocabulary, account type.
 *
 * A low knowledge score is not silently accepted: the response tells the wizard
 * to offer the demo path, and the record keeps the score for the operator.
 */
export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await rateLimit("onboarding-profile", account.id, 10, 60 * 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request body" }, { status: 400 });

  const text = (value: unknown, max = 160) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const dateOfBirth = text(body.dateOfBirth, 10);
  const nationality = text(body.nationality, 100);
  const addressLine1 = text(body.addressLine1);
  const city = text(body.city, 100);
  const postcode = text(body.postcode, 20);
  const employmentStatus = text(body.employmentStatus, 60);
  const sourceOfFunds = text(body.sourceOfFunds, 60);
  const annualIncome = text(body.annualIncome, 60);
  const tradingExperience = text(body.tradingExperience, 40);
  const accountType = text(body.accountType, 20) || "standard";
  const platform = text(body.platform, 20) || "mt5";
  const baseCurrency = text(body.baseCurrency, 3).toUpperCase() || "USD";
  const answers = Array.isArray(body.answers) ? body.answers : null;

  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return NextResponse.json({ error: "Enter your date of birth.", field: "dateOfBirth" }, { status: 400 });
  const dob = new Date(`${dateOfBirth}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return NextResponse.json({ error: "Enter a valid date of birth.", field: "dateOfBirth" }, { status: 400 });
  const age = ageFrom(dob);
  if (age < AGE_MIN) {
    return NextResponse.json({ error: `You must be at least ${AGE_MIN} to open an account.`, code: "UNDERAGE", field: "dateOfBirth" }, { status: 400 });
  }
  if (age > 120) return NextResponse.json({ error: "Enter a valid date of birth.", field: "dateOfBirth" }, { status: 400 });
  if (!nationality) return NextResponse.json({ error: "Select your nationality.", field: "nationality" }, { status: 400 });
  if (!addressLine1 || !city) return NextResponse.json({ error: "Enter your residential address.", field: "addressLine1" }, { status: 400 });
  if (!employmentStatus) return NextResponse.json({ error: "Select your employment status.", field: "employmentStatus" }, { status: 400 });
  if (!sourceOfFunds) return NextResponse.json({ error: "Select your main source of funds.", field: "sourceOfFunds" }, { status: 400 });
  if (!annualIncome) return NextResponse.json({ error: "Select your income range.", field: "annualIncome" }, { status: 400 });
  if (!tradingExperience) return NextResponse.json({ error: "Select your trading experience.", field: "tradingExperience" }, { status: 400 });
  if (!answers || answers.length === 0) return NextResponse.json({ error: "Answer the suitability questions.", field: "answers" }, { status: 400 });
  if (!allowedAccountTypes.includes(accountType)) return NextResponse.json({ error: "Select an account type.", field: "accountType" }, { status: 400 });
  if (!allowedPlatforms.includes(platform)) return NextResponse.json({ error: "Select a platform.", field: "platform" }, { status: 400 });
  if (!allowedCurrencies.includes(baseCurrency)) return NextResponse.json({ error: "Select a base currency.", field: "baseCurrency" }, { status: 400 });
  if (!["passport", "national_id", "driver_license"].includes(String(body.idType || "passport"))) {
    return NextResponse.json({ error: "Select the type of identity document you will upload.", field: "idType" }, { status: 400 });
  }

  const score = knowledgeScore(answers.map((answer: unknown) => Number(answer)));
  const hasTradedBefore = tradingExperience !== "none";

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.userProfile.upsert({
      where: { userId: account.id },
      create: {
        userId: account.id, dateOfBirth: dob, nationality, addressLine1, city, postcode,
        employmentStatus, sourceOfFunds, annualIncome, tradingExperience,
        knowledgeScore: score, accountType, platform, baseCurrency, completedAt: new Date(),
      },
      update: {
        dateOfBirth: dob, nationality, addressLine1, city, postcode,
        employmentStatus, sourceOfFunds, annualIncome, tradingExperience,
        knowledgeScore: score, accountType, platform, baseCurrency, completedAt: new Date(),
      },
    });
    await tx.user.update({
      where: { id: account.id },
      data: {
        accountType, platform, currency: baseCurrency,
        onboardingStatus: "kyc_pending",
        onboardingStep: 4,
      },
    });
    await writeAuditLog(
      {
        actorUserId: account.id, action: "onboarding.profile_completed", resource: "user", resourceId: account.id,
        outcome: "success", ipAddress: (req.headers.get("x-forwarded-for") || "").split(",")[0]?.trim() || "unknown",
        userAgent: req.headers.get("user-agent"), metadata: { knowledgeScore: score, accountType, platform, baseCurrency },
      },
      tx,
    );
  });

  return NextResponse.json({
    ok: true,
    step: 4,
    status: "kyc_pending",
    knowledgeScore: score,
    // Below 4/6 the wizard offers the demo path rather than a live account.
    suitability: score >= 4 ? "proceed" : "demo_recommended",
    experienceLevel: hasTradedBefore ? tradingExperience : "none",
  });
}
