-- Crypto deposit declarations + request-issued deposit details.
--
-- `senderAddress` and `txHash` record what the client claims about their transfer.
-- They are evidence for a human reviewer, never proof: a hash is only accepted as
-- settled when a configured provider confirms it.

ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "senderAddress" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "txHash" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "instructionsExpireAt" TIMESTAMP(3);

-- Instant-transfer wallets (Skrill, Neteller, Perfect Money …) get their receiving
-- account issued per request instead of published globally.
ALTER TABLE "FundingMethod" ADD COLUMN IF NOT EXISTS "detailsOnRequest" BOOLEAN NOT NULL DEFAULT false;

-- A declared transaction hash must not be reused across different funding records.
CREATE INDEX IF NOT EXISTS "Transaction_txHash_idx" ON "Transaction"("txHash");
