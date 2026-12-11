import type { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { resolveSession } from "./session";

export type AccountUser = {
  id: string;
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  status: string;
  kycStatus: string;
  currency: string;
  country: string | null;
  accountType: string;
  platform: string;
  language: string;
  balance: number;
  equity: number;
  margin: number;
  freeMargin: number;
  marginLevel: number;
  totalProfit: number;
  totalLoss: number;
  createdAt: Date;
  lastLogin: Date | null;
};

const ACCOUNT_SELECT = {
  id: true, email: true, name: true, firstName: true, lastName: true,
  role: true, status: true, kycStatus: true, currency: true, country: true,
  accountType: true, platform: true, language: true, balance: true, equity: true,
  margin: true, freeMargin: true, marginLevel: true, totalProfit: true,
  totalLoss: true, createdAt: true, lastLogin: true,
} as const;

/**
 * The single server-side authorization entry point for authenticated routes.
 *
 * Every call re-reads the account from PostgreSQL, so a suspended, deleted or
 * role-changed account loses access immediately even with an unexpired token.
 * Route handlers must never trust ids or roles supplied in a request body.
 */
export async function getAccountUser(req: NextRequest): Promise<AccountUser | null> {
  const session = await resolveSession(req);
  if (!session) return null;

  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: ACCOUNT_SELECT });
  if (!user) return null;
  if (user.status !== "active") return null;
  if (user.role !== session.role) return null;

  return user as AccountUser;
}

export async function getAdminUser(req: NextRequest): Promise<AccountUser | null> {
  const user = await getAccountUser(req);
  return user && user.role === "admin" ? user : null;
}
