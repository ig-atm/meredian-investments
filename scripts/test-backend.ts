import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { paiseToInr } from "../src/lib/format";
import {
  computeCyclePayoutPaise,
  createWithdrawalHold,
  creditCycleReturn,
} from "../src/lib/services/finance";

async function main() {
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const email = `backend.test.${uniqueSuffix}@example.com`;
  let userId: string | null = null;

  try {
    console.log("1. Setting up temporary verified investor, wallet, and bank account...");
    const plan = await prisma.investmentPlan.findFirst({
      where: { tierLevel: 6 },
      orderBy: { tierLevel: "asc" },
    });
    assert(plan, "Seeded InvestmentPlan Tier 6 not found. Run `npm run db:seed` first.");

    const principalPaise = plan.minAmountPaise; // ₹1,00,000 for Tier 6

    const user = await prisma.user.create({
      data: {
        email,
        name: "Backend Verification Investor",
        role: "CLIENT",
        kycStatus: "VERIFIED",
        wallet: {
          create: {
            investedPrincipal: 0n,
            accruedReturns: 0n,
            availableToWithdraw: 0n,
          },
        },
      },
    });
    userId = user.id;

    const bankAccount = await prisma.bankAccount.create({
      data: {
        userId: user.id,
        accountHolderName: "Backend Verification Investor",
        accountNumber: "50100987654321",
        ifscCode: "HDFC0001234",
        bankName: "HDFC Bank",
        isVerified: true,
      },
    });

    console.log(
      `2. Simulating deposit of Rs. ${paiseToInr(principalPaise).toLocaleString("en-IN")} on Tier ${plan.tierLevel} (${plan.name})...`
    );

    const depositResult = await prisma.$transaction(
      async (tx) => {
        const depositTx = await tx.transaction.create({
          data: {
            userId: user.id,
            planId: plan.id,
            type: "DEPOSIT",
            amountPaise: principalPaise,
            status: "COMPLETED",
            gatewayOrderId: `test_ord_${uniqueSuffix}`,
            gatewayPaymentId: `test_pay_${uniqueSuffix}`,
          },
        });

        const position = await tx.portfolioPosition.create({
          data: {
            userId: user.id,
            planId: plan.id,
            principalPaise,
            totalEarnedPaise: 0n,
            status: "ACTIVE",
            nextPayoutAt: new Date(Date.now() + plan.settlementMinutes * 60_000),
          },
        });

        const wallet = await tx.wallet.update({
          where: { userId: user.id },
          data: {
            investedPrincipal: { increment: principalPaise },
          },
        });

        const ledger = await tx.ledgerEntry.create({
          data: {
            userId: user.id,
            entryType: "CREDIT_DEPOSIT",
            amountPaise: principalPaise,
            balanceAfterPaise: wallet.investedPrincipal + wallet.availableToWithdraw,
            description: `Simulated deposit for Tier ${plan.tierLevel} (${plan.name})`,
          },
        });

        return { depositTx, position, wallet, ledger };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    assert.equal(depositResult.wallet.investedPrincipal, principalPaise);
    assert.equal(depositResult.wallet.availableToWithdraw, 0n);

    console.log("3. Forcing nextPayoutAt to now and triggering creditCycleReturn()...");
    await prisma.portfolioPosition.update({
      where: { id: depositResult.position.id },
      data: { nextPayoutAt: new Date(Date.now() - 1000) },
    });

    const expectedPayoutPaise = computeCyclePayoutPaise(
      principalPaise,
      plan.cycleRoiBps
    );
    assert(expectedPayoutPaise >= 10_000n, "Expected payout should be >= Rs. 100 for withdrawal test");

    const creditResult = await creditCycleReturn(depositResult.position.id);
    assert(creditResult, "creditCycleReturn should return settlement result");
    assert.equal(creditResult.payoutPaise, expectedPayoutPaise);

    // Ensure duplicate settlement immediately after returns null
    const duplicateCredit = await creditCycleReturn(depositResult.position.id);
    assert.equal(duplicateCredit, null, "Second immediate creditCycleReturn must return null");

    console.log("4. Verifying wallet balance and ledger integrity after cycle settlement...");
    const walletAfterReturn = await prisma.wallet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    assert.equal(walletAfterReturn.investedPrincipal, principalPaise);
    assert.equal(walletAfterReturn.accruedReturns, expectedPayoutPaise);
    assert.equal(walletAfterReturn.availableToWithdraw, expectedPayoutPaise);

    const updatedPosition = await prisma.portfolioPosition.findUniqueOrThrow({
      where: { id: depositResult.position.id },
    });
    assert.equal(updatedPosition.totalEarnedPaise, expectedPayoutPaise);
    assert(updatedPosition.lastPayoutAt !== null, "lastPayoutAt should be set");
    assert(
      updatedPosition.nextPayoutAt.getTime() > Date.now(),
      "nextPayoutAt should advance to next cycle"
    );

    const ledgerAfterReturn = await prisma.ledgerEntry.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });
    assert.equal(ledgerAfterReturn.length, 2);
    assert.equal(ledgerAfterReturn[0].entryType, "CREDIT_DEPOSIT");
    assert.equal(ledgerAfterReturn[0].amountPaise, principalPaise);
    assert.equal(ledgerAfterReturn[1].entryType, "CREDIT_RETURN");
    assert.equal(ledgerAfterReturn[1].amountPaise, expectedPayoutPaise);
    assert.equal(ledgerAfterReturn[1].balanceAfterPaise, expectedPayoutPaise);

    console.log("5. Testing instant withdrawal hold via createWithdrawalHold()...");
    const withdrawPaise = 10_000n; // Rs. 100
    const withdrawalResult = await createWithdrawalHold({
      userId: user.id,
      bankAccountId: bankAccount.id,
      amountPaise: withdrawPaise,
    });

    assert.equal(withdrawalResult.withdrawalRequest.status, "PENDING");
    assert.equal(withdrawalResult.withdrawalRequest.amountPaise, withdrawPaise);
    assert.equal(
      withdrawalResult.wallet.availableToWithdraw,
      expectedPayoutPaise - withdrawPaise
    );

    const ledgerAfterWithdrawal = await prisma.ledgerEntry.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });
    assert.equal(ledgerAfterWithdrawal.length, 3);
    assert.equal(ledgerAfterWithdrawal[2].entryType, "DEBIT_WITHDRAWAL");
    assert.equal(ledgerAfterWithdrawal[2].amountPaise, withdrawPaise);
    assert.equal(
      ledgerAfterWithdrawal[2].balanceAfterPaise,
      expectedPayoutPaise - withdrawPaise
    );

    // Verify availableToWithdraw invariant against ledger return credits minus withdrawal debits
    const netAvailableFromLedger = ledgerAfterWithdrawal.reduce((sum, entry) => {
      if (entry.entryType === "CREDIT_RETURN") return sum + entry.amountPaise;
      if (entry.entryType === "DEBIT_WITHDRAWAL") return sum - entry.amountPaise;
      return sum;
    }, 0n);

    const finalWallet = await prisma.wallet.findUniqueOrThrow({
      where: { userId: user.id },
    });
    assert.equal(netAvailableFromLedger, finalWallet.availableToWithdraw);

    console.log(
      `ALL CHECKS PASSED: Principal=${paiseToInr(finalWallet.investedPrincipal)} INR, Returns=${paiseToInr(finalWallet.accruedReturns)} INR, AvailableAfterHold=${paiseToInr(finalWallet.availableToWithdraw)} INR`
    );
  } finally {
    if (userId) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
      console.log("Cleanup: removed temporary test user and cascaded records.");
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Backend test failed:", err);
  process.exit(1);
});
