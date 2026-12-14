import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAuth } from "@/lib/guards";

export async function GET() {
  try {
    const session = await requireAuth();

    const [wallet, positions, transactions] = await Promise.all([
      prisma.wallet.findUnique({
        where: { userId: session.user.id },
        select: {
          id: true,
          userId: true,
          investedPrincipal: true,
          accruedReturns: true,
          availableToWithdraw: true,
          updatedAt: true,
        },
      }),
      prisma.portfolioPosition.findMany({
        where: { userId: session.user.id },
        orderBy: { startedAt: "desc" },
        select: {
          id: true,
          userId: true,
          planId: true,
          principalPaise: true,
          totalEarnedPaise: true,
          status: true,
          startedAt: true,
          lastPayoutAt: true,
          nextPayoutAt: true,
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
        where: { userId: session.user.id },
        take: 100,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          userId: true,
          planId: true,
          type: true,
          amountPaise: true,
          status: true,
          gatewayOrderId: true,
          gatewayPaymentId: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json(
      serializeBigInt({
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          role: session.user.role,
          kycStatus: session.user.kycStatus,
        },
        wallet,
        positions: positions.map((p) => ({
          ...p,
          principalInr: paiseToInr(p.principalPaise),
          totalEarnedInr: paiseToInr(p.totalEarnedPaise),
        })),
        transactions: transactions.map((t) => ({
          ...t,
          amountInr: paiseToInr(t.amountPaise),
        })),
      })
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}
