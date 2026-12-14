import { PrismaClient } from "@prisma/client";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Client = any;

// The generated client types every model; the offline fallback cannot, so the
// delegate return types are `any` there. These annotations keep the PR surfaces.

const globalForPrisma = global as unknown as { prisma: Client };

/**
 * Prisma Client is the production data layer.
 *
 * When `prisma generate` cannot run (its engine binaries are downloaded from
 * binaries.prisma.sh, which some sandboxes block) the fallback in
 * scripts/prisma-engine-fallback.mjs installs an *uninitialised* client whose
 * constructor throws. Rather than crash every route, we detect that shim and
 * use the pg-backed development data layer in scripts/dev-pg-prisma.mjs, which
 * implements the same API this codebase uses. A normal install always gets the
 * real Prisma Client here — the fallback never runs.
 */
function createClient(): Client {
  try {
    return new PrismaClient() as Client;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/did not initialize|not be generated|not generated/i.test(message)) throw error;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient: DevPrismaClient } = require("../../scripts/dev-pg-prisma.mjs");
    console.warn("[prisma] Using the pg-backed development data layer (Prisma engines unavailable).");
    return new DevPrismaClient() as Client;
  }
}

export const prisma = globalForPrisma.prisma || createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
