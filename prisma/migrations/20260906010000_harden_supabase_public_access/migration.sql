-- Supabase-only: the anon/authenticated roles exist only on Supabase.
--
-- Scope matters here. This project may share a `public` schema with other
-- applications, so a blanket
--   REVOKE ALL ON ALL TABLES IN SCHEMA public
-- would silently cut off every other app's row-level-security grants the moment
-- this migration ran. The revoke is therefore limited to the tables this
-- application actually owns, named explicitly and quoted exactly as Prisma
-- creates them.
--
-- Likewise, do not REVOKE on public.rls_auto_enable(): that function only exists
-- when Supabase's "automatic RLS" feature is enabled. On a project without it,
-- referencing the name raises 42883 and fails the whole migration — which is
-- how this file previously behaved.
DO $$
DECLARE
  app_tables TEXT[] := ARRAY[
    'AuditLog', 'BonusLedger', 'DepositDetailRequest', 'FundingMethod',
    'KycDocument', 'LegalAcceptance', 'MfaMethod', 'MfaRecoveryCode',
    'OAuthAccount', 'OpsChallenge', 'PasswordResetToken', 'Promotion',
    'PromotionEnrollment', 'RateLimitBucket', 'Session', 'Trade',
    'Transaction', 'TrustedDevice', 'User', 'UserProfile', 'WatchlistItem'
  ];
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    -- The application reaches PostgreSQL through Prisma on the trusted server.
    -- These tables must not be reachable through Supabase's Data API roles,
    -- which would bypass the server-side authorization layer entirely.
    FOREACH tbl IN ARRAY app_tables LOOP
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = tbl
      ) THEN
        -- %I quotes the identifier, preserving the CamelCase exactly.
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon, authenticated', tbl);
      END IF;
    END LOOP;

    -- Revoke EXECUTE only for functions this application created, and only if
    -- they exist. Supabase's own public functions are left untouched because
    -- revoking them would break features this app does not own.
    DECLARE
      fn RECORD;
    BEGIN
      FOR fn IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.prokind = 'f'
          AND p.proname NOT IN ('rls_auto_enable')
          AND p.proowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
      LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn.sig);
      END LOOP;
    END;
  END IF;
END $$;
