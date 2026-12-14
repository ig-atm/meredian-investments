import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatInr, paiseToInr } from "@/lib/format";

export class FinanceDomainError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "FinanceDomainError";
    this.status = status;
  }
}

export function computeCyclePayoutPaise(
  principalPaise: bigint,
  cycleRoiBps: number
): bigint {
  return (principalPaise * BigInt(cycleRoiBps)) / 10000n;
}

/**
 * Atomically credits a single settlement cycle return for an ACTIVE PortfolioPosition
 * whose nextPayoutAt <= now. Returns null if another worker already processed this cycle.
 */
export async function creditCycleReturn(positionId: string) {
  const now = new Date();

  return prisma.$transaction(
    async (tx) => {
      const position = await tx.portfolioPosition.findUnique({
        where: { id: positionId },
        include: { plan: true },
      });

      if (!position || position.status !== "ACTIVE" || position.nextPayoutAt > now) {
        return null;
      }

      const nextPayoutAt = new Date(
        now.getTime() + position.plan.settlementMinutes * 60_000
      );

      // Atomic conditional claim prevents double-crediting under overlapping cron invocations
      const claimed = await tx.portfolioPosition.updateMany({
        where: {
          id: position.id,
          status: "ACTIVE",
          nextPayoutAt: position.nextPayoutAt,
        },
        data: {
          lastPayoutAt: now,
          nextPayoutAt,
        },
      });

      if (claimed.count === 0) {
        return null;
      }

      const payoutPaise = computeCyclePayoutPaise(
        position.principalPaise,
        position.plan.cycleRoiBps
      );

      if (payoutPaise <= 0n) {
        return null;
      }

      await tx.portfolioPosition.update({
        where: { id: position.id },
        data: {
          totalEarnedPaise: { increment: payoutPaise },
        },
      });

      const wallet = await tx.wallet.upsert({
        where: { userId: position.userId },
        update: {
          accruedReturns: { increment: payoutPaise },
          availableToWithdraw: { increment: payoutPaise },
        },
        create: {
          userId: position.userId,
          investedPrincipal: position.principalPaise,
          accruedReturns: payoutPaise,
          availableToWithdraw: payoutPaise,
        },
      });

      const txRef = `cron_ret_${now.getTime().toString(36)}_${position.id.slice(-6)}_${Math.random().toString(36).slice(2, 6)}`;

      await tx.transaction.create({
        data: {
          userId: position.userId,
          planId: position.planId,
          type: "RETURN",
          amountPaise: payoutPaise,
          gatewayOrderId: txRef,
          status: "COMPLETED",
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: position.userId,
          entryType: "CREDIT_RETURN",
          amountPaise: payoutPaise,
          balanceAfterPaise: wallet.availableToWithdraw,
          description: `Cycle return settled for Tier ${position.plan.tierLevel} (${position.plan.name})`,
        },
      });

      return {
        positionId: position.id,
        userId: position.userId,
        planId: position.planId,
        tierLevel: position.plan.tierLevel,
        payoutPaise,
        nextPayoutAt,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

/**
 * Places an atomic zero-lock-in withdrawal hold by decrementing availableToWithdraw,
 * inserting a PENDING WITHDRAWAL transaction, a DEBIT_WITHDRAWAL ledger entry,
 * and a PENDING WithdrawalRequest.
 */
export async function createWithdrawalHold(params: {
  userId: string;
  bankAccountId: string;
  amountPaise: bigint;
}) {
  const { userId, bankAccountId, amountPaise } = params;

  if (amountPaise < 10000n) {
    throw new FinanceDomainError(400, "Minimum withdrawal amount is ₹100.");
  }

  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, kycStatus: true },
      });
      if (!user) {
        throw new FinanceDomainError(401, "Account not found.");
      }
      if (user.kycStatus !== "VERIFIED") {
        throw new FinanceDomainError(
          403,
          "KYC verification is required before submitting withdrawal requests."
        );
      }

      const bankAccount = await tx.bankAccount.findFirst({
        where: { id: bankAccountId, userId },
      });
      if (!bankAccount) {
        throw new FinanceDomainError(404, "Selected bank account not found.");
      }

      const wallet = await tx.wallet.findUnique({
        where: { userId },
      });
      const availablePaise = wallet?.availableToWithdraw ?? 0n;

      if (amountPaise > availablePaise) {
        throw new FinanceDomainError(
          400,
          `Requested amount (${formatInr(paiseToInr(amountPaise))}) exceeds available withdrawable balance (${formatInr(paiseToInr(availablePaise))}).`
        );
      }

      const updatedWallet = await tx.wallet.update({
        where: { userId },
        data: {
          availableToWithdraw: { decrement: amountPaise },
        },
      });

      const payoutTx = await tx.transaction.create({
        data: {
          userId,
          type: "WITHDRAWAL",
          amountPaise,
          gatewayOrderId: `wdr_req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          status: "PENDING",
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId,
          entryType: "DEBIT_WITHDRAWAL",
          amountPaise,
          balanceAfterPaise: updatedWallet.availableToWithdraw,
          description: `Withdrawal hold to ${bankAccount.bankName} (${bankAccount.ifscCode})`,
        },
      });

      const withdrawalRequest = await tx.withdrawalRequest.create({
        data: {
          userId,
          amountPaise,
          bankAccountId: bankAccount.id,
          status: "PENDING",
        },
        include: { bankAccount: true },
      });

      return {
        withdrawalRequest,
        transaction: payoutTx,
        wallet: updatedWallet,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}
