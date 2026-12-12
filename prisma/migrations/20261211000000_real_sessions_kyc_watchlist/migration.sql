-- Real-data hardening (2026-12-11)
-- 1. KYC documents store the actual uploaded bytes instead of a file URL.
-- 2. Revocable server-side sessions so logout invalidates the JWT.
-- 3. Account-level watchlist instead of per-browser localStorage.

ALTER TABLE "KycDocument" ADD COLUMN IF NOT EXISTS "mimeType" TEXT;
ALTER TABLE "KycDocument" ADD COLUMN IF NOT EXISTS "fileSize" INTEGER;
ALTER TABLE "KycDocument" ADD COLUMN IF NOT EXISTS "fileData" BYTEA;
ALTER TABLE "KycDocument" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "KycDocument" ADD COLUMN IF NOT EXISTS "retentionEndsAt" TIMESTAMP(3);

-- The legacy column held a caller-supplied URL (no document was ever stored).
ALTER TABLE "KycDocument" DROP COLUMN IF EXISTS "fileUrl";

CREATE INDEX IF NOT EXISTS "KycDocument_userId_submittedAt_idx" ON "KycDocument"("userId", "submittedAt");
CREATE INDEX IF NOT EXISTS "KycDocument_status_submittedAt_idx" ON "KycDocument"("status", "submittedAt");

CREATE TABLE IF NOT EXISTS "Session" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userAgent" TEXT,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX IF NOT EXISTS "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");
CREATE INDEX IF NOT EXISTS "Session_expiresAt_idx" ON "Session"("expiresAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Session_userId_fkey') THEN
    ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "WatchlistItem" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "symbol" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WatchlistItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "WatchlistItem_userId_symbol_key" ON "WatchlistItem"("userId", "symbol");
CREATE INDEX IF NOT EXISTS "WatchlistItem_userId_idx" ON "WatchlistItem"("userId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WatchlistItem_userId_fkey') THEN
    ALTER TABLE "WatchlistItem" ADD CONSTRAINT "WatchlistItem_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
