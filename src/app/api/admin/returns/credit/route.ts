import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";

const creditReturnsSchema = z.object({
  scope: z.enum(["PLAN", "POSITION"]),
  targetId: z.string().min(1, "Please select a target plan or portfolio position."),
  updateType: z.enum(["YIELD_PERCENT", "NAV_VALUE"]),
  value: z.number().finite().positive("Value must be greater than zero."),
});

class AdminActionError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();

    const body = await request.json().catch(() => null);
    const parsed = creditReturnsSchema.safeParse(body);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid return update payload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { scope, targetId, updateType, value } = parsed.data;

    const batchResult = await prisma.$transaction(
      async (tx) => {
        const positions =
          scope === "PLAN"
            ? await tx.portfolioPosition.findMany({
                where: { planId: targetId, status: "ACTIVE" },
                include: {
                  user: { select: { id: true, name: true, email: true } },
                  plan: { select: { id: true, name: true, settlementMinutes: true } },
                },
                orderBy: { startedAt: "asc" },
              })
            : await tx.portfolioPosition.findMany({
                where: { id: targetId },
                include: {
                  user: { select: { id: true, name: true, email: true } },
                  plan: { select: { id: true, name: true, settlementMinutes: true } },
                },
              });

        if (positions.length === 0) {
          throw new AdminActionError(
            404,
            scope === "PLAN"
              ? "No active portfolio positions found under this investment plan."
              : "Portfolio position not found."
          );
        }

        if (scope === "POSITION" && positions[0].status !== "ACTIVE") {
          throw new AdminActionError(
            400,
            "Only ACTIVE portfolio positions can receive return updates."
          );
        }

        const stamp = Date.now().toString(36);
        const updates: Array<{
          positionId: string;
          clientName: string;
          planName: string;
          previousValue: number;
          creditAmount: number;
          newValue: number;
          transactionId: string;
        }> = [];

        let totalCreditedPaise = 0n;

        for (let i = 0; i < positions.length; i++) {
          const pos = positions[i];
          const currentValPaise = pos.principalPaise + pos.totalEarnedPaise;

          let newTotalValPaise: bigint;
          if (updateType === "YIELD_PERCENT") {
            newTotalValPaise = BigInt(
              Math.round(Number(currentValPaise) * (1 + value / 100))
            );
          } else if (scope === "POSITION") {
            newTotalValPaise = BigInt(Math.round(value * 100));
          } else {
            newTotalValPaise = BigInt(Math.round(Number(currentValPaise) * value));
          }

          const creditPaise = newTotalValPaise - currentValPaise;
          if (creditPaise <= 0n) {
            throw new AdminActionError(
              400,
              "Computed return credit must be greater than ₹0.00."
            );
          }

          const now = new Date();
          const nextPayoutAt = new Date(
            now.getTime() + pos.plan.settlementMinutes * 60_000
          );

          await tx.portfolioPosition.update({
            where: { id: pos.id },
            data: {
              totalEarnedPaise: { increment: creditPaise },
              lastPayoutAt: now,
              nextPayoutAt,
            },
          });

          const wallet = await tx.wallet.upsert({
            where: { userId: pos.userId },
            update: {
              accruedReturns: { increment: creditPaise },
              availableToWithdraw: { increment: creditPaise },
            },
            create: {
              userId: pos.userId,
              investedPrincipal: 0n,
              accruedReturns: creditPaise,
              availableToWithdraw: creditPaise,
            },
          });

          const createdTx = await tx.transaction.create({
            data: {
              userId: pos.userId,
              planId: pos.planId,
              type: "RETURN",
              amountPaise: creditPaise,
              gatewayOrderId: `int_ret_${stamp}_${i}_${Math.random().toString(36).slice(2, 6)}`,
              status: "COMPLETED",
            },
          });

          await tx.ledgerEntry.create({
            data: {
              userId: pos.userId,
              entryType: "CREDIT_RETURN",
              amountPaise: creditPaise,
              balanceAfterPaise: wallet.availableToWithdraw,
              description: `Yield credited for ${pos.plan.name}`,
            },
          });

          totalCreditedPaise += creditPaise;
          updates.push({
            positionId: pos.id,
            clientName: pos.user.name ?? pos.user.email,
            planName: pos.plan.name,
            previousValue: Number(currentValPaise) / 100,
            creditAmount: Number(creditPaise) / 100,
            newValue: Number(newTotalValPaise) / 100,
            transactionId: createdTx.id,
          });
        }

        await recordAuditLog(tx, {
          actorId: session.user.id,
          action:
            updateType === "NAV_VALUE" ? "NAV_UPDATED" : "BATCH_RETURN_CREDITED",
          targetId,
          metadata: {
            scope,
            updateType,
            value,
            updatedCount: updates.length,
            totalCreditedInr: Number(totalCreditedPaise) / 100,
          },
        });

        return {
          updatedCount: updates.length,
          totalCreditedUsd: Number(totalCreditedPaise) / 100,
          updates,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json(batchResult, { status: 201 });
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    if (err instanceof AdminActionError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
