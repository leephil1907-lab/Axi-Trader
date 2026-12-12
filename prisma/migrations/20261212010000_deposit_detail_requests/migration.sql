-- Client-requested deposit details for instant-transfer wallets.
-- Details are issued by an operator per request and expire, so a rotated
-- receiving account is never presented as current.

CREATE TABLE IF NOT EXISTS "DepositDetailRequest" (
  "id"              TEXT NOT NULL,
  "userId"          TEXT NOT NULL,
  "methodKey"       TEXT NOT NULL,
  "amount"          DOUBLE PRECISION NOT NULL DEFAULT 0,
  "currency"        TEXT NOT NULL DEFAULT 'USD',
  "amountRequested" BOOLEAN NOT NULL DEFAULT false,
  "status"          TEXT NOT NULL DEFAULT 'pending',
  "details"         TEXT,
  "issuedAt"        TIMESTAMP(3),
  "issuedBy"        TEXT,
  "expiresAt"       TIMESTAMP(3),
  "declineReason"   TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DepositDetailRequest_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "DepositDetailRequest"
    ADD CONSTRAINT "DepositDetailRequest_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "DepositDetailRequest_userId_status_idx" ON "DepositDetailRequest"("userId", "status");
CREATE INDEX IF NOT EXISTS "DepositDetailRequest_status_createdAt_idx" ON "DepositDetailRequest"("status", "createdAt");
