-- =============================================================================
-- Supabase / PostgreSQL Query & Index Optimizations for Meridian Capital
-- Run after applying Prisma schema to PostgreSQL (e.g. via psql / Supabase SQL Editor)
-- Follows supabase-postgres-best-practices:
--   - query-partial-indexes
--   - query-covering-indexes
--   - schema-constraints (idempotent DO $$ blocks)
--   - monitor-pg-stat-statements
--   - schema-foreign-key-indexes
-- =============================================================================

-- 1. Partial Covering Index for Automated 30-45 Min Settlement Cron Worker
-- Keeps index compact by excluding CLOSED positions and allows Index-Only Scans.
CREATE INDEX IF NOT EXISTS "idx_portfolio_position_active_due"
  ON "PortfolioPosition" ("nextPayoutAt" ASC)
  INCLUDE ("id", "userId", "planId", "principalPaise")
  WHERE "status" = 'ACTIVE';

-- 2. Partial Covering Index for Active/Pending Withdrawal Queue & Admin Metrics
CREATE INDEX IF NOT EXISTS "idx_withdrawal_request_unfinalized"
  ON "WithdrawalRequest" ("status", "createdAt" DESC)
  INCLUDE ("userId", "bankAccountId", "amountPaise")
  WHERE "status" IN ('PENDING', 'APPROVED');

-- 3. Partial Index for Platform Total Credited Returns Aggregation
CREATE INDEX IF NOT EXISTS "idx_transaction_return_completed"
  ON "Transaction" ("createdAt" DESC)
  INCLUDE ("amountPaise")
  WHERE "type" = 'RETURN' AND "status" = 'COMPLETED';

-- 4. Partial Index for Pending Withdrawal Transaction Reconciliation
CREATE INDEX IF NOT EXISTS "idx_transaction_pending_withdrawal"
  ON "Transaction" ("userId", "amountPaise", "createdAt" ASC)
  WHERE "type" = 'WITHDRAWAL' AND "status" = 'PENDING';

-- 5. Partial Covering Index for Pending Client KYC Verification Queue
CREATE INDEX IF NOT EXISTS "idx_user_client_kyc_pending"
  ON "User" ("createdAt" ASC)
  INCLUDE ("id", "name", "email", "kycStatus")
  WHERE "role" = 'CLIENT' AND "kycStatus" = 'PENDING';

-- 6. Covering Indexes for Hot Auth & Wallet Lookups (Index-Only Scans)
CREATE INDEX IF NOT EXISTS "idx_wallet_user_covering"
  ON "Wallet" ("userId")
  INCLUDE ("investedPrincipal", "accruedReturns", "availableToWithdraw");

CREATE INDEX IF NOT EXISTS "idx_user_email_auth_covering"
  ON "User" ("email")
  INCLUDE ("id", "name", "role", "kycStatus", "passwordHash");

-- 7. Idempotent Domain Integrity CHECK Constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_wallet_non_negative'
      AND conrelid = 'public."Wallet"'::regclass
  ) THEN
    ALTER TABLE public."Wallet"
      ADD CONSTRAINT chk_wallet_non_negative
      CHECK (
        "investedPrincipal" >= 0
        AND "accruedReturns" >= 0
        AND "availableToWithdraw" >= 0
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_position_amounts_valid'
      AND conrelid = 'public."PortfolioPosition"'::regclass
  ) THEN
    ALTER TABLE public."PortfolioPosition"
      ADD CONSTRAINT chk_position_amounts_valid
      CHECK ("principalPaise" > 0 AND "totalEarnedPaise" >= 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_transaction_amount_positive'
      AND conrelid = 'public."Transaction"'::regclass
  ) THEN
    ALTER TABLE public."Transaction"
      ADD CONSTRAINT chk_transaction_amount_positive
      CHECK ("amountPaise" > 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_withdrawal_amount_positive'
      AND conrelid = 'public."WithdrawalRequest"'::regclass
  ) THEN
    ALTER TABLE public."WithdrawalRequest"
      ADD CONSTRAINT chk_withdrawal_amount_positive
      CHECK ("amountPaise" > 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_investment_plan_bounds'
      AND conrelid = 'public."InvestmentPlan"'::regclass
  ) THEN
    ALTER TABLE public."InvestmentPlan"
      ADD CONSTRAINT chk_investment_plan_bounds
      CHECK (
        "tierLevel" BETWEEN 1 AND 10
        AND "minAmountPaise" > 0
        AND ("maxAmountPaise" IS NULL OR "maxAmountPaise" >= "minAmountPaise")
        AND "cycleRoiBps" > 0
        AND "settlementMinutes" > 0
      );
  END IF;
END $$;

-- 8. Row-Level Security (RLS) Protection against Direct PostgREST Access
-- Enables RLS on all financial tables so Supabase anon/authenticated browser keys
-- cannot query or mutate tables directly outside Prisma server routes.
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Wallet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PortfolioPosition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Transaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."LedgerEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."BankAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."WithdrawalRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AuditLog" ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- Diagnostic Queries (Run ad-hoc in Supabase SQL Editor / psql)
-- =============================================================================
-- Find any remaining unindexed foreign key columns:
-- SELECT conrelid::regclass AS table_name, a.attname AS fk_column
-- FROM pg_constraint c
-- JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
-- WHERE c.contype = 'f'
--   AND NOT EXISTS (
--     SELECT 1 FROM pg_index i
--     WHERE i.indrelid = c.conrelid AND a.attnum = ANY(i.indkey)
--   );
--
-- Inspect slow queries via pg_stat_statements:
-- CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
-- SELECT calls, round(total_exec_time::numeric, 2) AS total_ms,
--        round(mean_exec_time::numeric, 2) AS mean_ms, query
-- FROM pg_stat_statements
-- ORDER BY total_exec_time DESC
-- LIMIT 15;
