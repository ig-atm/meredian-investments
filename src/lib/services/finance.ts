import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatInr, paiseToInr } from "@/lib/format";

type TxClient = Prisma.TransactionClient;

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

async function applySettledDepositInTx(
  tx: TxClient,
  params: {
    userId: string;
    planId: string;
    creditPaise: bigint;
    orderId: string;
    settledPrefix?: string;
  }
) {
  const plan = await tx.investmentPlan.findUniqueOrThrow({
    where: { id: params.planId },
  });

  const nextPayoutAt = new Date(Date.now() + plan.settlementMinutes * 60_000);

  const existingPosition = await tx.portfolioPosition.findFirst({
    where: {
      userId: params.userId,
      planId: params.planId,
      status: "ACTIVE",
    },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });

  let positionId: string;
  if (existingPosition) {
    const updated = await tx.portfolioPosition.update({
      where: { id: existingPosition.id },
      data: {
        principalPaise: { increment: params.creditPaise },
      },
      select: { id: true },
    });
    positionId = updated.id;
  } else {
    const created = await tx.portfolioPosition.create({
      data: {
        userId: params.userId,
        planId: params.planId,
        principalPaise: params.creditPaise,
        totalEarnedPaise: 0n,
        status: "ACTIVE",
        nextPayoutAt,
      },
      select: { id: true },
    });
    positionId = created.id;
  }

  const wallet = await tx.wallet.upsert({
    where: { userId: params.userId },
    update: {
      investedPrincipal: { increment: params.creditPaise },
    },
    create: {
      userId: params.userId,
      investedPrincipal: params.creditPaise,
      accruedReturns: 0n,
      availableToWithdraw: 0n,
    },
    select: { investedPrincipal: true, availableToWithdraw: true },
  });

  const label = params.settledPrefix ?? "Deposit settled";
  await tx.ledgerEntry.create({
    data: {
      userId: params.userId,
      entryType: "CREDIT_DEPOSIT",
      amountPaise: params.creditPaise,
      balanceAfterPaise: wallet.investedPrincipal + wallet.availableToWithdraw,
      description: `${label} for Tier ${plan.tierLevel} (${plan.name})`,
    },
  });

  const user = await tx.user.findUnique({
    where: { id: params.userId },
    select: { name: true, email: true },
  });

  return {
    positionId,
    plan,
    notify: user
      ? {
          to: user.email,
          investorName: user.name ?? user.email,
          planName: plan.name,
          tierLevel: plan.tierLevel,
          amountFormatted: formatInr(paiseToInr(params.creditPaise)),
          orderId: params.orderId,
        }
      : null,
  };
}

/**
 * Atomically marks a PENDING gateway deposit transaction as COMPLETED and credits
 * PortfolioPosition, Wallet, and LedgerEntry. Safe under duplicate webhook delivery.
 */
export async function settleExistingDepositTransaction(params: {
  orderId: string;
  paymentId?: string | null;
  fallbackPlanId?: string | null;
}) {
  return prisma.$transaction(
    async (tx) => {
      const existingTx = await tx.transaction.findUnique({
        where: { gatewayOrderId: params.orderId },
      });

      if (!existingTx) {
        return { outcome: "NOT_FOUND" as const };
      }

      const claimed = await tx.transaction.updateMany({
        where: { id: existingTx.id, status: "PENDING" },
        data: {
          status: "COMPLETED",
          gatewayPaymentId: params.paymentId ?? undefined,
        },
      });

      if (claimed.count === 0) {
        return {
          outcome: "IDEMPOTENT" as const,
          transactionId: existingTx.id,
        };
      }

      const resolvedPlanId = existingTx.planId ?? params.fallbackPlanId ?? null;
      if (!resolvedPlanId) {
        throw new Error(
          `Unable to resolve investment plan for order ${params.orderId}`
        );
      }

      const settled = await applySettledDepositInTx(tx, {
        userId: existingTx.userId,
        planId: resolvedPlanId,
        creditPaise: existingTx.amountPaise,
        orderId: params.orderId,
      });

      return {
        outcome: "CREDITED" as const,
        transactionId: existingTx.id,
        positionId: settled.positionId,
        notify: settled.notify,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}

/**
 * Instantly records and settles a demo deposit without external Razorpay gateway
 * credentials, preserving full PortfolioPosition, Wallet, and LedgerEntry invariants.
 */
export async function settleDemoDeposit(params: {
  userId: string;
  planId: string;
  amountPaise: bigint;
  orderId: string;
  paymentId: string;
}) {
  return prisma.$transaction(
    async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          userId: params.userId,
          planId: params.planId,
          type: "DEPOSIT",
          amountPaise: params.amountPaise,
          gatewayOrderId: params.orderId,
          gatewayPaymentId: params.paymentId,
          status: "COMPLETED",
        },
        select: { id: true },
      });

      const settled = await applySettledDepositInTx(tx, {
        userId: params.userId,
        planId: params.planId,
        creditPaise: params.amountPaise,
        orderId: params.orderId,
        settledPrefix: "Demo deposit settled",
      });

      return {
        transactionId: transaction.id,
        positionId: settled.positionId,
        plan: settled.plan,
        notify: settled.notify,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}
