import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAuth } from "@/lib/guards";

export async function GET() {
  try {
    const session = await requireAuth();

    const [wallet, positions, transactions] = await Promise.all([
      prisma.wallet.findUnique({ where: { userId: session.user.id } }),
      prisma.portfolioPosition.findMany({
        where: { userId: session.user.id },
        include: { plan: true },
        orderBy: { startedAt: "desc" },
      }),
      prisma.transaction.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: "desc" },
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
