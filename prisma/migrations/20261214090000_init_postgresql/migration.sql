-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CLIENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "KycStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PositionStatus" AS ENUM ('ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('DEPOSIT', 'RETURN', 'WITHDRAWAL');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('CREDIT_DEPOSIT', 'CREDIT_RETURN', 'DEBIT_WITHDRAWAL');

-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'DISBURSED', 'REJECTED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'CLIENT',
    "kycStatus" "KycStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "investedPrincipal" BIGINT NOT NULL DEFAULT 0,
    "accruedReturns" BIGINT NOT NULL DEFAULT 0,
    "availableToWithdraw" BIGINT NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvestmentPlan" (
    "id" TEXT NOT NULL,
    "tierLevel" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "minAmountPaise" BIGINT NOT NULL,
    "maxAmountPaise" BIGINT,
    "cycleRoiBps" INTEGER NOT NULL,
    "settlementMinutes" INTEGER NOT NULL,
    "isInstantLiquidity" BOOLEAN NOT NULL DEFAULT true,
    "badgeText" TEXT NOT NULL,

    CONSTRAINT "InvestmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioPosition" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "principalPaise" BIGINT NOT NULL,
    "totalEarnedPaise" BIGINT NOT NULL DEFAULT 0,
    "status" "PositionStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastPayoutAt" TIMESTAMP(3),
    "nextPayoutAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioPosition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT,
    "type" "TransactionType" NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "gatewayOrderId" TEXT,
    "gatewayPaymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entryType" "LedgerEntryType" NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "balanceAfterPaise" BIGINT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountHolderName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "ifscCode" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WithdrawalRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "utrNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_kycStatus_createdAt_idx" ON "User"("role", "kycStatus", "createdAt");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_userId_key" ON "Wallet"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "InvestmentPlan_tierLevel_key" ON "InvestmentPlan"("tierLevel");

-- CreateIndex
CREATE UNIQUE INDEX "InvestmentPlan_name_key" ON "InvestmentPlan"("name");

-- CreateIndex
CREATE INDEX "PortfolioPosition_status_nextPayoutAt_idx" ON "PortfolioPosition"("status", "nextPayoutAt");

-- CreateIndex
CREATE INDEX "PortfolioPosition_userId_status_nextPayoutAt_idx" ON "PortfolioPosition"("userId", "status", "nextPayoutAt");

-- CreateIndex
CREATE INDEX "PortfolioPosition_userId_startedAt_idx" ON "PortfolioPosition"("userId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "PortfolioPosition_planId_status_startedAt_idx" ON "PortfolioPosition"("planId", "status", "startedAt");

-- CreateIndex
CREATE INDEX "PortfolioPosition_startedAt_idx" ON "PortfolioPosition"("startedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_gatewayOrderId_key" ON "Transaction"("gatewayOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_gatewayPaymentId_key" ON "Transaction"("gatewayPaymentId");

-- CreateIndex
CREATE INDEX "Transaction_userId_createdAt_idx" ON "Transaction"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Transaction_userId_type_status_createdAt_idx" ON "Transaction"("userId", "type", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_type_status_idx" ON "Transaction"("type", "status");

-- CreateIndex
CREATE INDEX "Transaction_planId_idx" ON "Transaction"("planId");

-- CreateIndex
CREATE INDEX "Transaction_createdAt_idx" ON "Transaction"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "LedgerEntry_userId_createdAt_id_idx" ON "LedgerEntry"("userId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "LedgerEntry_userId_entryType_createdAt_id_idx" ON "LedgerEntry"("userId", "entryType", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "BankAccount_userId_idx" ON "BankAccount"("userId");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_userId_createdAt_idx" ON "WithdrawalRequest"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_status_createdAt_idx" ON "WithdrawalRequest"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_createdAt_idx" ON "WithdrawalRequest"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_bankAccountId_idx" ON "WithdrawalRequest"("bankAccountId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_targetId_createdAt_idx" ON "AuditLog"("targetId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioPosition" ADD CONSTRAINT "PortfolioPosition_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioPosition" ADD CONSTRAINT "PortfolioPosition_planId_fkey" FOREIGN KEY ("planId") REFERENCES "InvestmentPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_planId_fkey" FOREIGN KEY ("planId") REFERENCES "InvestmentPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankAccount" ADD CONSTRAINT "BankAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- =============================================================================
-- Additional PostgreSQL Partial Indexes, Covering Indexes, & CHECK Constraints
-- =============================================================================

CREATE INDEX IF NOT EXISTS "idx_portfolio_position_active_due"
  ON "PortfolioPosition" ("nextPayoutAt" ASC)
  INCLUDE ("id", "userId", "planId", "principalPaise")
  WHERE "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "idx_withdrawal_request_unfinalized"
  ON "WithdrawalRequest" ("status", "createdAt" DESC)
  INCLUDE ("userId", "bankAccountId", "amountPaise")
  WHERE "status" IN ('PENDING', 'APPROVED');

CREATE INDEX IF NOT EXISTS "idx_transaction_return_completed"
  ON "Transaction" ("createdAt" DESC)
  INCLUDE ("amountPaise")
  WHERE "type" = 'RETURN' AND "status" = 'COMPLETED';

CREATE INDEX IF NOT EXISTS "idx_transaction_pending_withdrawal"
  ON "Transaction" ("userId", "amountPaise", "createdAt" ASC)
  WHERE "type" = 'WITHDRAWAL' AND "status" = 'PENDING';

CREATE INDEX IF NOT EXISTS "idx_user_client_kyc_pending"
  ON "User" ("createdAt" ASC)
  INCLUDE ("id", "name", "email", "kycStatus")
  WHERE "role" = 'CLIENT' AND "kycStatus" = 'PENDING';

CREATE INDEX IF NOT EXISTS "idx_wallet_user_covering"
  ON "Wallet" ("userId")
  INCLUDE ("investedPrincipal", "accruedReturns", "availableToWithdraw");

CREATE INDEX IF NOT EXISTS "idx_user_email_auth_covering"
  ON "User" ("email")
  INCLUDE ("id", "name", "role", "kycStatus", "passwordHash");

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
