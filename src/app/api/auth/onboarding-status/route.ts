import { NextRequest, NextResponse } from "next/server";
import { getAccountUser } from "@/lib/session-user";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Lightweight onboarding state for the portal shell.
 *
 * The dashboard banner and the "finish setup" prompts read this endpoint so a
 * half-onboarded account is always pointed back at the wizard, whatever route it
 * lands on. It only ever returns progress, never identity documents.
 */
export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [user, profile] = await Promise.all([
    prisma.user.findUnique({
      where: { id: account.id },
      select: { onboardingStatus: true, onboardingStep: true, kycStatus: true, emailVerifiedAt: true, mfaEnabled: true },
    }),
    prisma.userProfile.findUnique({ where: { userId: account.id }, select: { completedAt: true, knowledgeScore: true } }),
  ]);

  const status = user?.onboardingStatus ?? "profile_pending";
  return NextResponse.json({
    status,
    step: user?.onboardingStep ?? 3,
    kycStatus: user?.kycStatus ?? account.kycStatus,
    emailVerified: Boolean(user?.emailVerifiedAt),
    mfaEnabled: Boolean(user?.mfaEnabled),
    profileComplete: Boolean(profile?.completedAt),
    knowledgeScore: profile?.knowledgeScore ?? null,
    // What the applicant still has to do, in order, so the UI never guesses.
    remaining: [
      ...(profile?.completedAt ? [] : ["Complete your profile"]),
      ...(user?.kycStatus === "verified" ? [] : ["Verify your identity"]),
    ],
    done: status === "complete",
    resumeUrl: status === "complete" ? null : "/onboarding/",
  });
}
