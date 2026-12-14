import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, guardErrorResponse } from "@/lib/guards";
import { paiseToInr, serializeBigInt } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAuth();
    const userId = session.user.id;

    const [wallet, positions, recentTransactions] = await Promise.all([
      prisma.wallet.findUnique({
        where: { userId },
      }),
      prisma.portfolioPosition.findMany({
        where: {
          userId,
          status: "ACTIVE",
        },
        orderBy: { nextPayoutAt: "asc" },
        include: {
          plan: {
            select: {
              id: true,
              tierLevel: true,
              name: true,
              cycleRoiBps: true,
              settlementMinutes: true,
              isInstantLiquidity: true,
              badgeText: true,
            },
          },
        },
      }),
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          plan: {
            select: {
              id: true,
              tierLevel: true,
              name: true,
            },
          },
        },
      }),
    ]);

    const walletPayload = wallet
      ? {
          ...wallet,
          investedPrincipalInr: paiseToInr(wallet.investedPrincipal),
          accruedReturnsInr: paiseToInr(wallet.accruedReturns),
          availableToWithdrawInr: paiseToInr(wallet.availableToWithdraw),
        }
      : {
          userId,
          investedPrincipal: BigInt(0),
          accruedReturns: BigInt(0),
          availableToWithdraw: BigInt(0),
          investedPrincipalInr: 0,
          accruedReturnsInr: 0,
          availableToWithdrawInr: 0,
        };

    const formattedPositions = positions.map((position) => ({
      ...position,
      principalInr: paiseToInr(position.principalPaise),
      totalEarnedInr: paiseToInr(position.totalEarnedPaise),
    }));

    const formattedTransactions = recentTransactions.map((tx) => ({
      ...tx,
      amountInr: paiseToInr(tx.amountPaise),
    }));

    return NextResponse.json(
      serializeBigInt({
        wallet: walletPayload,
        positions: formattedPositions,
        recentTransactions: formattedTransactions,
      })
    );
  } catch (err) {
    const guardResponse = guardErrorResponse(err);
    if (guardResponse) return guardResponse;
    console.error("GET /api/dashboard/overview error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
