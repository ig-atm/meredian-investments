import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();

    const [
      activePositionsAgg,
      creditedReturnsAgg,
      pendingWithdrawalsAgg,
      approvedWithdrawalsAgg,
      walletAgg,
    ] = await Promise.all([
      prisma.portfolioPosition.aggregate({
        where: { status: "ACTIVE" },
        _count: { _all: true },
        _sum: { principalPaise: true, totalEarnedPaise: true },
      }),
      prisma.transaction.aggregate({
        where: { type: "RETURN", status: "COMPLETED" },
        _count: { _all: true },
        _sum: { amountPaise: true },
      }),
      prisma.withdrawalRequest.aggregate({
        where: { status: "PENDING" },
        _count: { _all: true },
        _sum: { amountPaise: true },
      }),
      prisma.withdrawalRequest.aggregate({
        where: { status: "APPROVED" },
        _count: { _all: true },
        _sum: { amountPaise: true },
      }),
      prisma.wallet.aggregate({
        _sum: {
          investedPrincipal: true,
          accruedReturns: true,
          availableToWithdraw: true,
        },
      }),
    ]);

    const activePrincipalPaise = activePositionsAgg._sum.principalPaise ?? 0n;
    const activeEarnedPaise = activePositionsAgg._sum.totalEarnedPaise ?? 0n;
    const totalAumPaise = activePrincipalPaise + activeEarnedPaise;

    const totalCreditedReturnsPaise = creditedReturnsAgg._sum.amountPaise ?? 0n;
    const pendingWithdrawalsPaise = pendingWithdrawalsAgg._sum.amountPaise ?? 0n;
    const approvedWithdrawalsPaise = approvedWithdrawalsAgg._sum.amountPaise ?? 0n;

    const walletInvestedPaise = walletAgg._sum.investedPrincipal ?? 0n;
    const walletAccruedPaise = walletAgg._sum.accruedReturns ?? 0n;
    const walletAvailablePaise = walletAgg._sum.availableToWithdraw ?? 0n;

    return NextResponse.json(
      serializeBigInt({
        totalAumPaise,
        totalAumInr: paiseToInr(totalAumPaise),
        totalActivePositions: activePositionsAgg._count._all,
        activePrincipalPaise,
        activePrincipalInr: paiseToInr(activePrincipalPaise),
        totalCreditedReturnsPaise,
        totalCreditedReturnsInr: paiseToInr(totalCreditedReturnsPaise),
        totalCreditedReturnsCount: creditedReturnsAgg._count._all,
        pendingWithdrawalsCount: pendingWithdrawalsAgg._count._all,
        pendingWithdrawalsPaise,
        pendingWithdrawalsInr: paiseToInr(pendingWithdrawalsPaise),
        approvedWithdrawalsCount: approvedWithdrawalsAgg._count._all,
        approvedWithdrawalsPaise,
        approvedWithdrawalsInr: paiseToInr(approvedWithdrawalsPaise),
        walletTotals: {
          investedPrincipalPaise: walletInvestedPaise,
          investedPrincipalInr: paiseToInr(walletInvestedPaise),
          accruedReturnsPaise: walletAccruedPaise,
          accruedReturnsInr: paiseToInr(walletAccruedPaise),
          availableToWithdrawPaise: walletAvailablePaise,
          availableToWithdrawInr: paiseToInr(walletAvailablePaise),
        },
      })
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    console.error("GET /api/admin/metrics error:", err);
    return NextResponse.json(
      { error: "Failed to load platform metrics" },
      { status: 500 }
    );
  }
}
