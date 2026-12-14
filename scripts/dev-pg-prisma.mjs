/**
 * Prisma-compatible data layer backed by `pg` (node-postgres).
 *
 * WHY THIS EXISTS
 * ---------------
 * Prisma Client needs a native query engine binary downloaded from
 * binaries.prisma.sh by `prisma generate`. In network-locked sandboxes (and some
 * CI images) that host is unreachable, so `prisma generate` cannot run and the
 * app would not boot. This module implements the subset of the Prisma Client API
 * this codebase uses — findUnique / findFirst / findMany / count / aggregate /
 * create / createMany / update / updateMany / upsert / delete / deleteMany,
 * nested include / select / _count, $transaction and $queryRaw — directly
 * against PostgreSQL.
 *
 * SCOPE
 * -----
 * - Selected by `src/lib/prisma.ts` only when the generated Prisma Client is the
 *   "did not initialize" shim written by `scripts/prisma-engine-fallback.mjs`.
 *   When `prisma generate` succeeds (any normal install, CI, Docker, Vercel),
 *   the real Prisma Client is used and this file is never loaded.
 * - Development/preview only. It is not a general Prisma replacement.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import pg from "pg";

const RELATION_FIELDS = new Set();

const MODELS = {};
function register(model) {
  MODELS[model.name] = model;
}

/**
 * @param name          model name (= table name in prisma/schema.prisma)
 * @param fields        scalar columns: "Type" or [name, "json"|"bytes"]
 * @param relations     relation definitions
 * @param options       defaults / hasUpdatedAt / unique / hideFromData
 */
function m(name, fields, relations, options = {}) {
  const parsed = {};
  for (const [key, raw] of Object.entries(fields)) {
    if (Array.isArray(raw)) {
      parsed[key] = { kind: raw[1] === "json" ? "json" : raw[1] === "bytes" ? "bytes" : "scalar", type: raw[1], list: false };
    } else {
      parsed[key] = { kind: "scalar", type: raw, list: raw.endsWith("[]") };
    }
  }
  const relationMap = {};
  for (const rel of relations) {
    relationMap[rel.name] = rel;
    RELATION_FIELDS.add(rel.name);
  }
  return {
    name,
    fields: parsed,
    defaults: options.defaults || {},
    hasUpdatedAt: Boolean(options.hasUpdatedAt),
    unique: [{ fields: ["id"], name: "id" }, ...(options.unique || [])],
    relations: relationMap,
  };
}

const now = () => new Date();

register(
  m(
    "User",
    {
      id: "String",
      email: "String",
      password: "String?",
      name: "String",
      firstName: "String?",
      lastName: "String?",
      phone: "String?",
      country: "String?",
      language: "String",
      currency: "String",
      accountType: "String",
      platform: "String",
      role: "String",
      status: "String",
      kycStatus: "String",
      onboardingStatus: "String",
      onboardingStep: "Int",
      mfaEnabled: "Boolean",
      mfaEnforcedAt: "DateTime?",
      failedLoginCount: "Int",
      lockedUntil: "DateTime?",
      emailVerifiedAt: "DateTime?",
      marketingOptIn: "Boolean",
      balance: "Float",
      equity: "Float",
      margin: "Float",
      freeMargin: "Float",
      marginLevel: "Float",
      totalProfit: "Float",
      totalLoss: "Float",
      createdAt: "DateTime",
      updatedAt: "DateTime",
      lastLogin: "DateTime?",
    },
    [
      { name: "transactions", model: "Transaction", kind: "many", childFkField: "userId" },
      { name: "depositDetailRequests", model: "DepositDetailRequest", kind: "many", childFkField: "userId" },
      { name: "trades", model: "Trade", kind: "many", childFkField: "userId" },
      { name: "kycDocs", model: "KycDocument", kind: "many", childFkField: "userId" },
      { name: "promotions", model: "PromotionEnrollment", kind: "many", childFkField: "userId" },
      { name: "bonusLedger", model: "BonusLedger", kind: "many", childFkField: "userId" },
      { name: "auditLogs", model: "AuditLog", kind: "many", childFkField: "actorUserId" },
      { name: "passwordResets", model: "PasswordResetToken", kind: "many", childFkField: "userId" },
      { name: "sessions", model: "Session", kind: "many", childFkField: "userId" },
      { name: "watchlist", model: "WatchlistItem", kind: "many", childFkField: "userId" },
      { name: "oauthAccounts", model: "OAuthAccount", kind: "many", childFkField: "userId" },
      { name: "mfaMethods", model: "MfaMethod", kind: "many", childFkField: "userId" },
      { name: "mfaRecoveryCodes", model: "MfaRecoveryCode", kind: "many", childFkField: "userId" },
      { name: "trustedDevices", model: "TrustedDevice", kind: "many", childFkField: "userId" },
      { name: "profile", model: "UserProfile", kind: "one", childFkField: "userId" },
      { name: "legalAcceptances", model: "LegalAcceptance", kind: "many", childFkField: "userId" },
      { name: "opsChallenges", model: "OpsChallenge", kind: "many", childFkField: "userId" },
    ],
    {
      defaults: {
        id: () => randomUUID(),
        language: "en",
        currency: "USD",
        accountType: "standard",
        platform: "mt5",
        role: "user",
        status: "active",
        kycStatus: "not_started",
        onboardingStatus: "profile_pending",
        onboardingStep: 3,
        mfaEnabled: false,
        failedLoginCount: 0,
        marketingOptIn: false,
        balance: 0,
        equity: 0,
        margin: 0,
        freeMargin: 0,
        marginLevel: 0,
        totalProfit: 0,
        totalLoss: 0,
      },
      hasUpdatedAt: true,
      unique: [{ fields: ["email"], name: "email" }],
    },
  ),
);

register(
  m(
    "PasswordResetToken",
    { id: "String", userId: "String", codeHash: "String", expiresAt: "DateTime", usedAt: "DateTime?", attempts: "Int", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), attempts: 0 } },
  ),
);

register(
  m(
    "Transaction",
    {
      id: "String",
      userId: "String",
      type: "String",
      amount: "Float",
      currency: "String",
      method: "String",
      paymentReference: "String?",
      paymentDetails: "String?",
      status: "String",
      promotionEnrollmentId: "String?",
      createdAt: "DateTime",
      reviewedAt: "DateTime?",
      reviewedBy: "String?",
      senderAddress: "String?",
      txHash: "String?",
      instructionsExpireAt: "DateTime?",
      rejectionReason: "String?",
    },
    [
      { name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" },
      { name: "promotionEnrollment", model: "PromotionEnrollment", kind: "one", fkFields: ["promotionEnrollmentId"], refField: "id" },
      { name: "bonusLedger", model: "BonusLedger", kind: "one", childFkField: "transactionId" },
    ],
    { defaults: { id: () => randomUUID(), status: "pending" } },
  ),
);

register(
  m(
    "Trade",
    {
      id: "String",
      userId: "String",
      symbol: "String",
      type: "String",
      volume: "Float",
      openPrice: "Float",
      currentPrice: "Float",
      profit: "Float",
      stopLoss: "Float?",
      takeProfit: "Float?",
      openedAt: "DateTime",
      closedAt: "DateTime?",
    },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() } },
  ),
);

register(
  m(
    "KycDocument",
    {
      id: "String",
      userId: "String",
      type: "String",
      status: "String",
      fileName: "String",
      mimeType: "String?",
      fileSize: "Int?",
      fileData: ["fileData", "bytes"],
      submittedAt: "DateTime",
      retentionEndsAt: "DateTime?",
      reviewedAt: "DateTime?",
      reviewedBy: "String?",
      rejectionReason: "String?",
    },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), status: "pending" } },
  ),
);

register(
  m(
    "WatchlistItem",
    { id: "String", userId: "String", symbol: "String", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() }, unique: [{ fields: ["userId", "symbol"], name: "userId_symbol" }] },
  ),
);

register(
  m(
    "Session",
    {
      id: "String",
      userId: "String",
      tokenHash: "String",
      userAgent: "String?",
      ipAddress: "String?",
      createdAt: "DateTime",
      lastSeenAt: "DateTime",
      expiresAt: "DateTime",
      revokedAt: "DateTime?",
    },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() }, unique: [{ fields: ["tokenHash"], name: "tokenHash" }] },
  ),
);

register(
  m(
    "Promotion",
    {
      id: "String",
      code: "String",
      name: "String",
      description: "String",
      bonusPercent: "Float",
      minDeposit: "Float",
      maxBonus: "Float?",
      currency: "String",
      eligibleCountries: "String?",
      eligibleAccountTypes: "String?",
      firstDepositOnly: "Boolean",
      requiresTrade: "Boolean",
      active: "Boolean",
      startsAt: "DateTime",
      endsAt: "DateTime?",
      createdAt: "DateTime",
      updatedAt: "DateTime",
    },
    [
      { name: "enrollments", model: "PromotionEnrollment", kind: "many", childFkField: "promotionId" },
      { name: "bonusLedger", model: "BonusLedger", kind: "many", childFkField: "promotionId" },
    ],
    {
      defaults: { id: () => randomUUID(), bonusPercent: 100, minDeposit: 0, currency: "USD", firstDepositOnly: false, requiresTrade: false, active: false },
      hasUpdatedAt: true,
      unique: [{ fields: ["code"], name: "code" }],
    },
  ),
);

register(
  m(
    "PromotionEnrollment",
    { id: "String", userId: "String", promotionId: "String", status: "String", activatedAt: "DateTime", expiresAt: "DateTime?", qualifyingDepositId: "String?", completedAt: "DateTime?" },
    [
      { name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" },
      { name: "promotion", model: "Promotion", kind: "one", fkFields: ["promotionId"], refField: "id" },
      { name: "transactions", model: "Transaction", kind: "many", childFkField: "promotionEnrollmentId" },
      { name: "bonusLedger", model: "BonusLedger", kind: "many", childFkField: "enrollmentId" },
    ],
    { defaults: { id: () => randomUUID(), status: "active" }, unique: [{ fields: ["userId", "promotionId"], name: "userId_promotionId" }] },
  ),
);

register(
  m(
    "BonusLedger",
    { id: "String", userId: "String", promotionId: "String", enrollmentId: "String", transactionId: "String?", type: "String", status: "String", amount: "Float", currency: "String", description: "String", createdAt: "DateTime" },
    [
      { name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" },
      { name: "promotion", model: "Promotion", kind: "one", fkFields: ["promotionId"], refField: "id" },
      { name: "enrollment", model: "PromotionEnrollment", kind: "one", fkFields: ["enrollmentId"], refField: "id" },
      { name: "transaction", model: "Transaction", kind: "one", fkFields: ["transactionId"], refField: "id" },
    ],
    { defaults: { id: () => randomUUID(), type: "credit", status: "credited" }, unique: [{ fields: ["transactionId"], name: "transactionId" }] },
  ),
);

register(
  m(
    "FundingMethod",
    {
      id: "String",
      key: "String",
      name: "String",
      type: "String",
      enabled: "Boolean",
      countries: "String?",
      currencies: "String?",
      minAmount: "Float?",
      maxAmount: "Float?",
      instructions: "String?",
      asset: "String?",
      network: "String?",
      walletAddress: "String?",
      bankName: "String?",
      bankAccountName: "String?",
      bankAccount: "String?",
      bankRouting: "String?",
      bankSwift: "String?",
      payeeName: "String?",
      payeeAccount: "String?",
      stripeEnabled: "Boolean",
      detailsOnRequest: "Boolean",
      stripePublicKey: "String?",
      logoUrl: "String?",
      sortOrder: "Int",
      createdAt: "DateTime",
      updatedAt: "DateTime",
    },
    [],
    {
      defaults: { id: () => randomUUID(), enabled: false, stripeEnabled: false, detailsOnRequest: false, sortOrder: 0 },
      hasUpdatedAt: true,
      unique: [{ fields: ["key"], name: "key" }],
    },
  ),
);

register(
  m(
    "DepositDetailRequest",
    { id: "String", userId: "String", methodKey: "String", amount: "Float", currency: "String", amountRequested: "Boolean", status: "String", details: "String?", issuedAt: "DateTime?", issuedBy: "String?", expiresAt: "DateTime?", declineReason: "String?", createdAt: "DateTime", updatedAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), amount: 0, currency: "USD", amountRequested: false, status: "pending" }, hasUpdatedAt: true },
  ),
);

register(
  m(
    "AuditLog",
    {
      id: "String",
      actorUserId: "String?",
      action: "String",
      resource: "String",
      resourceId: "String?",
      outcome: "String",
      ipAddress: "String?",
      userAgent: "String?",
      requestId: "String?",
      metadata: ["metadata", "json"],
      createdAt: "DateTime",
    },
    [{ name: "actor", model: "User", kind: "one", fkFields: ["actorUserId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), outcome: "success" } },
  ),
);

register(
  m(
    "RateLimitBucket",
    { key: "String", windowStart: "DateTime", count: "Int", updatedAt: "DateTime" },
    [],
    { defaults: { count: 0 }, hasUpdatedAt: true, unique: [] },
  ),
);

register(
  m(
    "OAuthAccount",
    { id: "String", provider: "String", providerAccountId: "String", email: "String?", emailVerified: "Boolean", userId: "String", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), emailVerified: false }, unique: [{ fields: ["provider", "providerAccountId"], name: "provider_providerAccountId" }] },
  ),
);

register(
  m(
    "OpsChallenge",
    { id: "String", userId: "String?", purpose: "String", channel: "String", destination: "String", codeHash: "String", codeCipher: "String?", expiresAt: "DateTime", consumedAt: "DateTime?", attempts: "Int", resendCount: "Int", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), attempts: 0, resendCount: 0 } },
  ),
);

register(
  m(
    "MfaMethod",
    { id: "String", userId: "String", type: "String", label: "String", destination: "String?", secretCipher: "String?", confirmedAt: "DateTime?", lastUsedAt: "DateTime?", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID(), label: "" } },
  ),
);

register(
  m(
    "MfaRecoveryCode",
    { id: "String", userId: "String", codeHash: "String", usedAt: "DateTime?", createdAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() } },
  ),
);

register(
  m(
    "TrustedDevice",
    { id: "String", userId: "String", tokenHash: "String", label: "String?", userAgent: "String?", ipAddress: "String?", createdAt: "DateTime", lastSeenAt: "DateTime", expiresAt: "DateTime", revokedAt: "DateTime?" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() }, unique: [{ fields: ["tokenHash"], name: "tokenHash" }] },
  ),
);

register(
  m(
    "UserProfile",
    {
      id: "String", userId: "String", dateOfBirth: "DateTime?", nationality: "String?",
      addressLine1: "String?", addressLine2: "String?", city: "String?", postcode: "String?",
      employmentStatus: "String?", sourceOfFunds: "String?", annualIncome: "String?",
      tradingExperience: "String?", knowledgeScore: "Int?", accountType: "String",
      platform: "String", baseCurrency: "String", completedAt: "DateTime?",
      createdAt: "DateTime", updatedAt: "DateTime",
    },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    {
      defaults: { id: () => randomUUID(), accountType: "standard", platform: "mt5", baseCurrency: "USD" },
      hasUpdatedAt: true,
      unique: [{ fields: ["userId"], name: "userId" }],
    },
  ),
);

register(
  m(
    "LegalAcceptance",
    { id: "String", userId: "String", document: "String", version: "String", ipAddress: "String?", userAgent: "String?", acceptedAt: "DateTime" },
    [{ name: "user", model: "User", kind: "one", fkFields: ["userId"], refField: "id" }],
    { defaults: { id: () => randomUUID() } },
  ),
);

/** Every physical column per table (relation FK columns included). */
const COLUMNS = {
  User: ["id", "email", "password", "name", "firstName", "lastName", "phone", "country", "language", "currency", "accountType", "platform", "role", "status", "kycStatus", "onboardingStatus", "onboardingStep", "mfaEnabled", "mfaEnforcedAt", "failedLoginCount", "lockedUntil", "emailVerifiedAt", "marketingOptIn", "balance", "equity", "margin", "freeMargin", "marginLevel", "totalProfit", "totalLoss", "createdAt", "updatedAt", "lastLogin"],
  PasswordResetToken: ["id", "userId", "codeHash", "expiresAt", "usedAt", "attempts", "createdAt"],
  Transaction: ["id", "userId", "type", "amount", "currency", "method", "paymentReference", "paymentDetails", "status", "promotionEnrollmentId", "createdAt", "reviewedAt", "reviewedBy", "senderAddress", "txHash", "instructionsExpireAt", "rejectionReason"],
  Trade: ["id", "userId", "symbol", "type", "volume", "openPrice", "currentPrice", "profit", "stopLoss", "takeProfit", "openedAt", "closedAt"],
  KycDocument: ["id", "userId", "type", "status", "fileName", "mimeType", "fileSize", "fileData", "submittedAt", "retentionEndsAt", "reviewedAt", "reviewedBy", "rejectionReason"],
  WatchlistItem: ["id", "userId", "symbol", "createdAt"],
  Session: ["id", "userId", "tokenHash", "userAgent", "ipAddress", "createdAt", "lastSeenAt", "expiresAt", "revokedAt"],
  Promotion: ["id", "code", "name", "description", "bonusPercent", "minDeposit", "maxBonus", "currency", "eligibleCountries", "eligibleAccountTypes", "firstDepositOnly", "requiresTrade", "active", "startsAt", "endsAt", "createdAt", "updatedAt"],
  PromotionEnrollment: ["id", "userId", "promotionId", "status", "activatedAt", "expiresAt", "qualifyingDepositId", "completedAt"],
  BonusLedger: ["id", "userId", "promotionId", "enrollmentId", "transactionId", "type", "status", "amount", "currency", "description", "createdAt"],
  FundingMethod: ["id", "key", "name", "type", "enabled", "countries", "currencies", "minAmount", "maxAmount", "instructions", "asset", "network", "walletAddress", "bankName", "bankAccountName", "bankAccount", "bankRouting", "bankSwift", "payeeName", "payeeAccount", "stripeEnabled", "detailsOnRequest", "stripePublicKey", "logoUrl", "sortOrder", "createdAt", "updatedAt"],
  DepositDetailRequest: ["id", "userId", "methodKey", "amount", "currency", "amountRequested", "status", "details", "issuedAt", "issuedBy", "expiresAt", "declineReason", "createdAt", "updatedAt"],
  AuditLog: ["id", "actorUserId", "action", "resource", "resourceId", "outcome", "ipAddress", "userAgent", "requestId", "metadata", "createdAt"],
  RateLimitBucket: ["key", "windowStart", "count", "updatedAt"],
  OAuthAccount: ["id", "provider", "providerAccountId", "email", "emailVerified", "userId", "createdAt"],
  OpsChallenge: ["id", "userId", "purpose", "channel", "destination", "codeHash", "codeCipher", "expiresAt", "consumedAt", "attempts", "resendCount", "createdAt"],
  MfaMethod: ["id", "userId", "type", "label", "destination", "secretCipher", "confirmedAt", "lastUsedAt", "createdAt"],
  MfaRecoveryCode: ["id", "userId", "codeHash", "usedAt", "createdAt"],
  TrustedDevice: ["id", "userId", "tokenHash", "label", "userAgent", "ipAddress", "createdAt", "lastSeenAt", "expiresAt", "revokedAt"],
  UserProfile: ["id", "userId", "dateOfBirth", "nationality", "addressLine1", "addressLine2", "city", "postcode", "employmentStatus", "sourceOfFunds", "annualIncome", "tradingExperience", "knowledgeScore", "accountType", "platform", "baseCurrency", "completedAt", "createdAt", "updatedAt"],
  LegalAcceptance: ["id", "userId", "document", "version", "ipAddress", "userAgent", "acceptedAt"],
};

/** Timestamp columns filled at create time when the caller omits them. */
const CREATED_AT = {
  User: ["createdAt", "updatedAt"],
  PasswordResetToken: ["createdAt"],
  Transaction: ["createdAt"],
  Trade: ["openedAt"],
  KycDocument: ["submittedAt"],
  WatchlistItem: ["createdAt"],
  Session: ["createdAt", "lastSeenAt"],
  Promotion: ["createdAt", "updatedAt"],
  PromotionEnrollment: ["activatedAt"],
  BonusLedger: ["createdAt"],
  FundingMethod: ["createdAt", "updatedAt"],
  DepositDetailRequest: ["createdAt", "updatedAt"],
  AuditLog: ["createdAt"],
  RateLimitBucket: ["updatedAt"],
  OAuthAccount: ["createdAt"],
  OpsChallenge: ["createdAt"],
  MfaMethod: ["createdAt"],
  MfaRecoveryCode: ["createdAt"],
  TrustedDevice: ["createdAt", "lastSeenAt"],
  UserProfile: ["createdAt", "updatedAt"],
  LegalAcceptance: ["acceptedAt"],
};

/* ----------------------------------------------------------------- errors */

class KnownRequestError extends Error {
  constructor(code, message, meta) {
    super(message);
    this.name = "PrismaClientKnownRequestError";
    this.code = code;
    this.meta = meta;
    this.clientVersion = "dev-pg";
  }
}

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "PrismaClientValidationError";
  }
}

/* ---------------------------------------------------------------- pooling */

const storage = new AsyncLocalStorage();

function makePool(connectionString) {
  return new pg.Pool({
    connectionString,
    max: Number(process.env.PG_POOL_SIZE || 10),
    ssl: /sslmode=(require|verify)/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
  });
}

function pool() {
  const g = globalThis;
  if (!g.__axiPgPool) {
    const connectionString = process.env.DATABASE_URL || "";
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    g.__axiPgPool = makePool(connectionString);
  }
  return g.__axiPgPool;
}

async function usingClient(fn) {
  const ctx = storage.getStore();
  if (ctx) return fn(ctx.client);
  const client = await pool().connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

/* --------------------------------------------------------------- helpers  */

const col = (name) => `"${String(name).replace(/"/g, '""')}"`;

const fieldKind = (model, field) => {
  const meta = model.fields[field];
  if (!meta) return "";
  if (meta.type === "Float" || meta.type === "Int") return "number";
  if (meta.type === "Boolean") return "bool";
  if (meta.kind === "bytes") return "bytes";
  return "";
};

const PG_TYPE_KINDS = { 20: "number", 21: "number", 23: "number", 700: "number", 701: "number", 1700: "number" };

/** Bind parameters with the type of the Prisma field they came from. */
class Params {
  values = [];
  kinds = {};
  add(value, kind = "") {
    this.values.push(value);
    const ref = `$${this.values.length}`;
    if (kind) this.kinds[ref] = kind;
    return ref;
  }
  text(sql) {
    return sql.replace(/(\s|,|\()(\$\d+)(?=\s|,|\)|$)/g, (whole, lead, ref) => {
      const kind = this.kinds[ref];
      if (!kind) return whole;
      return `${lead}${ref}${kind === "number" ? "::float8" : kind === "bool" ? "::boolean" : ""}`;
    });
  }
  run(client, sql) {
    return client.query({ text: this.text(sql), values: this.values, types: { getTypeParser: (oid, format) => (format === "text" && PG_TYPE_KINDS[oid] ? (v) => Number(v) : pg.types.getTypeParser(oid, format)) } });
  }
}

/* ------------------------------------------------------------------ where */

function whereToSql(model, where, depth = 0) {
  if (!where) return null;
  if (depth > 12) throw new ValidationError("where nesting too deep");
  const parts = [];
  for (const [key, raw] of Object.entries(where)) {
    if (raw === undefined) continue;
    const compound = model.unique.find((u) => u.name === key && u.fields.length > 1);
    const aliased = !compound && key.includes("_") ? model.unique.find((u) => u.fields.join("_") === key && u.fields.length > 1) : compound;
    if (aliased && raw && typeof raw === "object") {
      for (const field of aliased.fields) {
        if (raw[field] === undefined) throw new ValidationError(`Compound unique ${key} on ${model.name} is missing ${field}`);
        parts.push({ op: "cmp", field, cmp: "eq", value: raw[field], kind: fieldKind(model, field) });
      }
      continue;
    }
    if (key === "AND" || key === "OR") {
      const items = (Array.isArray(raw) ? raw : [raw]).map((w) => whereToSql(model, w, depth + 1)).filter(Boolean);
      if (items.length) parts.push({ op: key === "AND" ? "and" : "or", items });
      continue;
    }
    if (key === "NOT") {
      const item = whereToSql(model, raw, depth + 1);
      if (item) parts.push({ op: "not", item });
      continue;
    }
    if (!COLUMNS[model.name].includes(key)) throw new ValidationError(`Unknown field "${key}" in where for ${model.name}`);
    const kind = fieldKind(model, key);
    const push = (cmp, value) => parts.push({ op: "cmp", field: key, cmp, value, kind });
    if (raw === null) {
      push("isNull", true);
      continue;
    }
    if (typeof raw !== "object" || raw instanceof Date || Array.isArray(raw) || Buffer.isBuffer(raw)) {
      push("eq", raw);
      continue;
    }
    if ("equals" in raw) push("eq", raw.equals);
    if ("not" in raw) push(raw.not === null ? "isNotNull" : "ne", raw.not);
    if ("in" in raw) push(Array.isArray(raw.in) && raw.in.length === 0 ? "inEmpty" : "in", raw.in);
    if ("notIn" in raw) push("notIn", raw.notIn);
    for (const [cmp, sqlCmp] of [["gt", "gt"], ["gte", "gte"], ["lt", "lt"], ["lte", "lte"]]) if (cmp in raw) push(sqlCmp, raw[cmp]);
    if ("startsWith" in raw) push(raw.mode === "insensitive" ? "ilike" : "like", `${raw.startsWith}%`);
    if ("endsWith" in raw) push(raw.mode === "insensitive" ? "ilike" : "like", `%${raw.endsWith}`);
    if ("contains" in raw) push(raw.mode === "insensitive" ? "ilike" : "like", `%${raw.contains}%`);
  }
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0] : { op: "and", items: parts };
}

function render(node, params) {
  if (!node) return "TRUE";
  switch (node.op) {
    case "and":
      return `(${node.items.map((i) => render(i, params)).join(" AND ")})`;
    case "or":
      return `(${node.items.map((i) => render(i, params)).join(" OR ")})`;
    case "not":
      return `(NOT ${render(node.item, params)})`;
    case "cmp": {
      const field = col(node.field);
      const kind = node.kind || "";
      switch (node.cmp) {
        case "isNull":
          return `${field} IS NULL`;
        case "isNotNull":
          return `${field} IS NOT NULL`;
        case "eq":
          return node.value === null ? `${field} IS NULL` : `${field} = ${params.add(node.value, kind)}`;
        case "ne":
          return node.value === null ? `${field} IS NOT NULL` : `${field} <> ${params.add(node.value, kind)}`;
        case "in":
          return `${field} IN (${node.value.map((v) => params.add(v, kind)).join(", ")})`;
        case "inEmpty":
          return "FALSE";
        case "notIn":
          return (node.value.length === 0 ? "TRUE" : `${field} NOT IN (${node.value.map((v) => params.add(v, kind)).join(", ")})`);
        case "gt":
          return `${field} > ${params.add(node.value, kind)}`;
        case "gte":
          return `${field} >= ${params.add(node.value, kind)}`;
        case "lt":
          return `${field} < ${params.add(node.value, kind)}`;
        case "lte":
          return `${field} <= ${params.add(node.value, kind)}`;
        case "like":
          return `${field} LIKE ${params.add(node.value)}`;
        case "ilike":
          return `${field} ILIKE ${params.add(node.value)}`;
        default:
          throw new ValidationError(`Unsupported comparison ${node.cmp}`);
      }
    }
    default:
      throw new ValidationError("Unsupported where node");
  }
}

function orderBySql(orderBy) {
  const list = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
  const parts = [];
  for (const entry of list) {
    for (const [field, dir] of Object.entries(entry)) {
      parts.push(`${col(field)} ${String(dir).toLowerCase() === "asc" ? "ASC" : "DESC"}`);
    }
  }
  return parts.length ? `ORDER BY ${parts.join(", ")}` : "";
}

function uniqueWhere(model, where) {
  const keys = Object.keys(where).filter((k) => where[k] !== undefined);
  if (keys.length === 1) {
    if (COLUMNS[model.name].includes(keys[0]) && model.unique.some((u) => u.name === keys[0] && u.fields.length === 1)) return;
  }
  const compound = model.unique.find((u) => u.name === keys[0] && u.fields.length > 1);
  if (keys.length === 1 && compound) return;
  throw new ValidationError(`findUnique on ${model.name} requires a unique selector; got ${keys.join(", ") || "nothing"}`);
}

/* ------------------------------------------------------- values / rows -- */

function coerce(model, field, value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const meta = model.fields[field];
  if (!meta) return value;
  if (meta.type === "DateTime") return value instanceof Date ? value : new Date(value);
  if (meta.type === "Float" || meta.type === "Int") return Number(value);
  if (meta.type === "Boolean") return Boolean(value);
  if (meta.kind === "json" && typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value)) return JSON.stringify(value);
  return value;
}

function columnsAndValues(model, data) {
  const cols = [];
  const values = [];
  const incs = [];
  for (const [field, raw] of Object.entries(data)) {
    if (raw === undefined) continue;
    if (!COLUMNS[model.name].includes(field)) throw new ValidationError(`Unknown field "${field}" on ${model.name}`);
    const isOperation =
      raw && typeof raw === "object" && !(raw instanceof Date) && !Buffer.isBuffer(raw) && !Array.isArray(raw) && model.fields[field]?.kind !== "json";
    if (isOperation && ("increment" in raw || "decrement" in raw)) {
      incs.push({ field, delta: Number(raw.increment ?? 0) - Number(raw.decrement ?? 0) });
      continue;
    }
    if (isOperation && "set" in raw) {
      cols.push(field);
      values.push(coerce(model, field, raw.set));
      continue;
    }
    cols.push(field);
    values.push(coerce(model, field, raw));
  }
  return { cols, values, incs };
}

function sanitizeRow(model, row) {
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    if (model.relations[key]) continue;
    let next = value;
    if (fieldKind(model, key) === "bytes" && typeof value === "string") next = Buffer.from(value.slice(2), "hex");
    out[key] = next;
  }
  return out;
}

function pick(row, selectFields) {
  if (!selectFields) return row;
  const out = {};
  for (const field of selectFields) if (field in row) out[field] = row[field];
  return out;
}

/* ------------------------------------------------------------- relations */

async function loadInclude(client, model, rows, include) {
  for (const [relName, specRaw] of Object.entries(include)) {
    if (!specRaw) continue;
    const spec = specRaw === true ? {} : specRaw;
    if (relName === "_count") {
      const rels = Object.entries(spec.select || {}).filter(([, v]) => v).map(([k]) => k);
      for (const row of rows) {
        const counts = {};
        for (const name of rels) {
          const rel = model.relations[name];
          if (!rel) continue;
          const params = new Params();
          const ref = params.add(row.id);
          const res = await params.run(client, `SELECT COUNT(*)::int AS c FROM ${col(rel.model)} WHERE ${col(rel.childFkField)} = ${ref}`);
          counts[name] = Number(res.rows[0]?.c ?? 0);
        }
        row._count = counts;
      }
      continue;
    }
    const rel = model.relations[relName];
    if (!rel) continue;
    const childMeta = MODELS[rel.model];
    const childSelect = spec.select;
    const selectFields = childSelect ? Object.keys(childSelect).filter((k) => childSelect[k] && COLUMNS[rel.model].includes(k)) : null;
    const columns = selectFields || COLUMNS[rel.model];
    const nestedInclude = spec.include && Object.keys(spec.include).length ? spec.include : null;

    if (rel.kind === "one") {
      const fkField = rel.fkFields?.[0];
      if (fkField && COLUMNS[model.name].includes(fkField)) {
        const fkValues = [...new Set(rows.map((r) => r[fkField]).filter((v) => v != null))];
        if (!fkValues.length) {
          for (const row of rows) row[relName] = null;
          continue;
        }
        const params = new Params();
        const ref = params.add(fkValues);
        const selectCols = [...new Set([...columns, rel.refField || "id", "id"])];
        const res = await params.run(client, `SELECT ${selectCols.map(col).join(", ")} FROM ${col(rel.model)} WHERE ${col(rel.refField || "id")} = ANY(${ref}::text[])`);
        const byKey = new Map(res.rows.map((r) => [String(r[rel.refField || "id"]), sanitizeRow(childMeta, r)]));
        const matched = [...byKey.values()];
        if (nestedInclude && matched.length) await loadInclude(client, childMeta, matched, nestedInclude);
        for (const row of rows) row[relName] = byKey.get(String(row[fkField])) ? pick(byKey.get(String(row[fkField])), selectFields) : null;
        continue;
      }
      // Parent side of a 1:1 relation: look the child up by its FK.
      const ids = [...new Set(rows.map((r) => r[rel.refField || "id"]).filter((v) => v != null))];
      if (!ids.length) {
        for (const row of rows) row[relName] = null;
        continue;
      }
      const params = new Params();
      const ref = params.add(ids);
      const res = await params.run(client, `SELECT ${[...new Set([...columns, rel.childFkField])].map(col).join(", ")} FROM ${col(rel.model)} WHERE ${col(rel.childFkField)} = ANY(${ref}::text[])`);
      const byParent = new Map(res.rows.map((r) => [String(r[rel.childFkField]), sanitizeRow(childMeta, r)]));
      const matched = [...byParent.values()];
      if (nestedInclude && matched.length) await loadInclude(client, childMeta, matched, nestedInclude);
      for (const row of rows) row[relName] = byParent.get(String(row.id)) ? pick(byParent.get(String(row.id)), selectFields) : null;
      continue;
    }

    const parentIds = [...new Set(rows.map((r) => r[rel.refField || "id"]).filter((v) => v != null))];
    if (!parentIds.length) {
      for (const row of rows) row[relName] = [];
      continue;
    }
    const params = new Params();
    const ref = params.add(parentIds);
    const tree = whereToSql(childMeta, spec.where);
    const manyCols = [...new Set([...columns, rel.childFkField])];
    let sql = `SELECT ${manyCols.map(col).join(", ")} FROM ${col(rel.model)} WHERE ${col(rel.childFkField)} = ANY(${ref}::text[])`;
    if (tree) sql += ` AND ${render(tree, params)}`;
    sql += ` ${orderBySql(spec.orderBy)}`;
    if (typeof spec.take === "number") sql += ` LIMIT ${Math.trunc(spec.take)}`;
    const res = await params.run(client, sql);
    const grouped = new Map();
    for (const raw of res.rows) {
      const key = String(raw[rel.childFkField]);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(sanitizeRow(childMeta, raw));
    }
    const all = [...grouped.values()].flat();
    if (nestedInclude && all.length) await loadInclude(client, childMeta, all, nestedInclude);
    for (const row of rows) row[relName] = (grouped.get(String(row.id)) || []).map((child) => pick(child, selectFields));
  }
}

/* -------------------------------------------------------------- delegate */

class Delegate {
  constructor(meta) {
    this.meta = meta;
  }

  run(fn) {
    return usingClient(fn);
  }

  async selectRows(client, args, override = {}) {
    const params = new Params();
    const where = override.where ?? args.where ?? {};
    const tree = whereToSql(this.meta, where);
    const select = args.select;
    const scalarSelect = select ? Object.keys(select).filter((k) => select[k] && COLUMNS[this.meta.name].includes(k)) : null;
    const columns = scalarSelect || COLUMNS[this.meta.name];
    const distinct = args.distinct ? (Array.isArray(args.distinct) ? args.distinct : [args.distinct]) : null;
    let sql = `SELECT ${distinct ? `DISTINCT ON (${distinct.map(col).join(", ")}) ` : ""}${[...new Set(columns)].map(col).join(", ")} FROM ${col(this.meta.name)}`;
    if (tree) sql += ` WHERE ${render(tree, params)}`;
    const order = orderBySql(args.orderBy);
    if (order) sql += ` ${order}`;
    const take = override.take ?? (typeof args.take === "number" ? args.take : undefined);
    const skip = override.skip ?? (typeof args.skip === "number" ? args.skip : undefined);
    if (take !== undefined) sql += ` LIMIT ${Math.trunc(take)}`;
    if (skip !== undefined) sql += ` OFFSET ${Math.trunc(skip)}`;
    const res = await params.run(client, sql);
    const rows = res.rows.map((row) => sanitizeRow(this.meta, row));
    const include = args.include;
    if (include) {
      const keys = Object.keys(include).filter((k) => include[k]);
      if (keys.length) {
        const alive = rows.filter(Boolean);
        await loadInclude(client, this.meta, alive, Object.fromEntries(keys.map((k) => [k, include[k]])));
      }
    }
    return rows;
  }

  findMany(args = {}) {
    return this.run((client) => this.selectRows(client, args));
  }

  findFirst(args = {}) {
    return this.run(async (client) => (await this.selectRows(client, args, { take: 1 }))[0] ?? null);
  }

  findUnique(args = {}) {
    return this.run(async (client) => {
      uniqueWhere(this.meta, args.where || {});
      return (await this.selectRows(client, args, { take: 1 }))[0] ?? null;
    });
  }

  async findUniqueOrThrow(args = {}) {
    const found = await this.findUnique(args);
    if (!found) throw new KnownRequestError("P2025", `Record not found on ${this.meta.name}`);
    return found;
  }

  count(args = {}) {
    return this.run(async (client) => {
      const params = new Params();
      const tree = whereToSql(this.meta, args.where);
      const res = await params.run(client, `SELECT COUNT(*)::int AS c FROM ${col(this.meta.name)}${tree ? ` WHERE ${render(tree, params)}` : ""}`);
      return Number(res.rows[0]?.c ?? 0);
    });
  }

  aggregate(args = {}) {
    return this.run(async (client) => {
      const params = new Params();
      const tree = whereToSql(this.meta, args.where);
      const selections = ['COUNT(*)::int AS "count_all"'];
      for (const [field, on] of Object.entries(args._sum || {})) if (on) selections.push(`SUM(${col(field)})::float AS "sum_${field}"`);
      for (const [field, on] of Object.entries(args._avg || {})) if (on) selections.push(`AVG(${col(field)})::float AS "avg_${field}"`);
      for (const [field, on] of Object.entries(args._max || {})) if (on) selections.push(`MAX(${col(field)}) AS "max_${field}"`);
      for (const [field, on] of Object.entries(args._min || {})) if (on) selections.push(`MIN(${col(field)}) AS "min_${field}"`);
      const res = await params.run(client, `SELECT ${selections.join(", ")} FROM ${col(this.meta.name)}${tree ? ` WHERE ${render(tree, params)}` : ""}`);
      const row = res.rows[0] || {};
      const out = {};
      const group = (prefix, source) => {
        const keys = Object.keys(source).filter((k) => source[k]);
        if (!keys.length) return;
        out[prefix] = Object.fromEntries(keys.map((f) => [f, row[`${prefix.slice(1)}_${f}`] ?? null]));
      };
      group("_sum", args._sum || {});
      group("_avg", args._avg || {});
      group("_max", args._max || {});
      group("_min", args._min || {});
      out._count = Number(row.count_all ?? 0);
      return out;
    });
  }

  async performCreate(client, args) {
    const data = { ...(args.data || {}) };
    for (const [field, def] of Object.entries(this.meta.defaults)) {
      if (data[field] === undefined) data[field] = typeof def === "function" ? def() : def;
    }
    for (const field of CREATED_AT[this.meta.name] || []) if (data[field] === undefined) data[field] = now();
    if (this.meta.hasUpdatedAt && data.updatedAt === undefined) data.updatedAt = now();
    for (const [field, value] of Object.entries(data)) {
      if (value === undefined) {
        delete data[field];
        continue;
      }
      if (value && typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value) && !Array.isArray(value) && value.connect !== undefined) {
        const relation = this.meta.relations[field];
        if (!relation) throw new ValidationError(`Cannot connect unknown relation "${field}" on ${this.meta.name}`);
        data[relation.fkFields[0]] = value.connect;
        delete data[field];
      }
      if (value && typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value) && !Array.isArray(value)) {
        const nestedKeys = ["create", "connectOrCreate", "createMany"];
        if (nestedKeys.some((k) => value[k] !== undefined)) throw new ValidationError(`Nested writes are not supported by the dev data layer (${this.meta.name}.${field})`);
      }
    }
    const { cols, values } = columnsAndValues(this.meta, data);
    const params = new Params();
    for (let i = 0; i < cols.length; i += 1) params.add(values[i], fieldKind(this.meta, cols[i]));
    const sql = `INSERT INTO ${col(this.meta.name)} (${cols.map(col).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`;
    try {
      const res = await params.run(client, sql);
      return sanitizeRow(this.meta, res.rows[0]);
    } catch (error) {
      throw translatePgError(error, this.meta.name);
    }
  }

  async create(args = {}) {
    return this.run(async (client) => this.finishOne(client, await this.performCreate(client, args), args));
  }

  createMany(args = {}) {
    return this.run(async (client) => {
      const items = Array.isArray(args.data) ? args.data : [args.data];
      let count = 0;
      for (const item of items) {
        await this.performCreate(client, { data: item });
        count += 1;
      }
      return { count };
    });
  }

  async performUpdate(client, where, data) {
    const params = new Params();
    const tree = whereToSql(this.meta, where);
    const { cols, values, incs } = columnsAndValues(this.meta, data);
    const sets = [];
    for (let i = 0; i < cols.length; i += 1) sets.push(`${col(cols[i])} = ${params.add(values[i], fieldKind(this.meta, cols[i]))}`);
    for (const inc of incs) sets.push(`${col(inc.field)} = COALESCE(${col(inc.field)}, 0) + ${inc.delta}`);
    if (this.meta.hasUpdatedAt) sets.push(`${col("updatedAt")} = NOW()`);
    if (!sets.length) {
      if (Object.keys(where).length === 0) throw new ValidationError("update requires data");
      const res = await params.run(client, `SELECT * FROM ${col(this.meta.name)} WHERE ${render(tree, params)}`);
      return res.rows.map((row) => sanitizeRow(this.meta, row));
    }
    const sql = `UPDATE ${col(this.meta.name)} SET ${sets.join(", ")} WHERE ${render(tree, params)} RETURNING *`;
    try {
      const res = await params.run(client, sql);
      return res.rows.map((row) => sanitizeRow(this.meta, row));
    } catch (error) {
      throw translatePgError(error, this.meta.name);
    }
  }

  update(args = {}) {
    return this.run(async (client) => {
      uniqueWhere(this.meta, args.where || {});
      const rows = await this.performUpdate(client, args.where || {}, args.data || {});
      if (!rows.length) throw new KnownRequestError("P2025", `Record to update not found on ${this.meta.name}`);
      return this.finishOne(client, rows[0], args);
    });
  }

  updateMany(args = {}) {
    return this.run(async (client) => {
      const rows = await this.performUpdate(client, args.where || {}, args.data || {});
      return { count: rows.length };
    });
  }

  async finishOne(client, row, args) {
    if (args.include) {
      const keys = Object.keys(args.include).filter((k) => args.include[k]);
      if (keys.length) await loadInclude(client, this.meta, [row], Object.fromEntries(keys.map((k) => [k, args.include[k]])));
    }
    if (args.select) {
      const fields = Object.keys(args.select).filter((k) => args.select[k] && COLUMNS[this.meta.name].includes(k));
      return pick(row, fields);
    }
    return row;
  }

  upsert(args = {}) {
    return this.run(async (client) => {
      const where = args.where || {};
      const existing = await this.selectRows(client, { where, select: args.select }, { take: 1 });
      if (existing.length) {
        if (!args.update || Object.keys(args.update).length === 0) return this.finishOne(client, existing[0], args);
        const updated = await this.performUpdate(client, where, args.update);
        return this.finishOne(client, updated[0] || existing[0], args);
      }
      return this.finishOne(client, await this.performCreate(client, { data: args.create }), args);
    });
  }

  delete(args = {}) {
    return this.run(async (client) => {
      const params = new Params();
      const tree = whereToSql(this.meta, args.where || {});
      const res = await params.run(client, `DELETE FROM ${col(this.meta.name)} WHERE ${render(tree, params)} RETURNING *`);
      if (!res.rows.length) throw new KnownRequestError("P2025", `Record to delete not found on ${this.meta.name}`);
      return sanitizeRow(this.meta, res.rows[0]);
    });
  }

  deleteMany(args = {}) {
    return this.run(async (client) => {
      const params = new Params();
      const tree = whereToSql(this.meta, args.where || {});
      const res = await params.run(client, `DELETE FROM ${col(this.meta.name)} WHERE ${render(tree, params)}`);
      return { count: res.rowCount ?? 0 };
    });
  }
}

function translatePgError(error, modelName) {
  const err = error || {};
  if (err.code === "23505") return new KnownRequestError("P2002", `Unique constraint failed on ${modelName}: ${err.constraint || err.detail || "duplicate key"}`, { target: err.constraint });
  if (err.code === "23503") return new KnownRequestError("P2003", `Foreign key constraint failed on ${modelName}`, { field: err.constraint });
  if (err.code === "23502") return new KnownRequestError("P2011", `Null constraint violation on ${modelName}`);
  return error;
}

/* -------------------------------------------------------------------- raw */

class SqlTemplate {
  constructor(strings, values) {
    this.strings = strings;
    this.values = values;
    let text = "";
    strings.forEach((chunk, i) => {
      text += chunk;
      if (i < values.length) {
        const value = values[i];
        text += value instanceof SqlTemplate ? `(${value.text})` : `$${values.indexOf(value) + 1}`;
      }
    });
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

/* ----------------------------------------------------------------- client */

const TOKENS = new WeakMap();

export class PrismaClient {
  constructor(options) {
    this._options = options;
    for (const name of Object.keys(MODELS)) {
      const key = name.charAt(0).toLowerCase() + name.slice(1);
      this[key] = new Delegate(MODELS[name]);
      TOKENS.set(this[key], this);
    }
    this.$parent = null;
  }

  async $connect() {
    await pool().query("SELECT 1");
  }

  async $disconnect() {
    await pool().end();
    globalThis.__axiPgPool = undefined;
  }

  async $queryRaw(strings, ...values) {
    const sql = String.raw({ raw: strings }, ...values.map((_, i) => `$${i + 1}`));
    return usingClient(async (client) => {
      const res = await client.query(sql, values);
      return res.rows;
    });
  }

  async $executeRaw(strings, ...values) {
    const sql = String.raw({ raw: strings }, ...values.map((_, i) => `$${i + 1}`));
    return usingClient(async (client) => {
      const res = await client.query(sql, values);
      return res.rowCount ?? 0;
    });
  }

  $transaction(arg, _options) {
    if (Array.isArray(arg)) {
      return usingClient(async (client) => {
        await client.query("BEGIN");
        try {
          const results = [];
          for (const entry of arg) results.push(await entry);
          await client.query("COMMIT");
          return results;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      });
    }
    if (typeof arg === "function") {
      return usingClient(async (client) => {
        await client.query("BEGIN");
        try {
          const result = await storage.run({ client, depth: 1 }, () => arg(this));
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        }
      });
    }
    throw new ValidationError("Unsupported $transaction argument");
  }

  $extends() {
    return this;
  }
}

/* ----------------------------------------------------------------- Prisma */

export const Prisma = {
  PrismaClientKnownRequestError: KnownRequestError,
  PrismaClientValidationError: ValidationError,
  PrismaClientInitializationError: class extends Error {},
  PrismaClientUnknownRequestError: class extends Error {},
  JsonNull: null,
  DbNull: null,
  AnyNull: null,
  Null: null,
  sql: (strings, ...values) => new SqlTemplate(strings, values),
  raw: (strings, ...values) => new SqlTemplate(strings, values),
  join: (parts) => parts,
  empty: new SqlTemplate([""], []),
  defineExtension: (ext) => ext,
  getExtensionContext: (ctx) => ctx,
  prismaVersion: { client: "dev-pg", engine: "dev-pg" },
};

export const __internal = { MODELS, COLUMNS };

export default { PrismaClient, Prisma };
