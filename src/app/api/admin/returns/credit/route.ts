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
        const rawPositions =
          scope === "PLAN"
            ? await tx.portfolioPosition.findMany({
                where: { planId: targetId, status: "ACTIVE" },
                select: {
                  id: true,
                  userId: true,
                  planId: true,
                  principalPaise: true,
                  totalEarnedPaise: true,
                  status: true,
                  user: { select: { id: true, name: true, email: true } },
                  plan: { select: { id: true, name: true, settlementMinutes: true } },
                },
                orderBy: [{ startedAt: "asc" }, { id: "asc" }],
              })
            : await tx.portfolioPosition.findMany({
                where: { id: targetId },
                select: {
                  id: true,
                  userId: true,
                  planId: true,
                  principalPaise: true,
                  totalEarnedPaise: true,
                  status: true,
                  user: { select: { id: true, name: true, email: true } },
                  plan: { select: { id: true, name: true, settlementMinutes: true } },
                },
              });

        if (rawPositions.length === 0) {
          throw new AdminActionError(
            404,
            scope === "PLAN"
              ? "No active portfolio positions found under this investment plan."
              : "Portfolio position not found."
          );
        }

        if (scope === "POSITION" && rawPositions[0].status !== "ACTIVE") {
          throw new AdminActionError(
            400,
            "Only ACTIVE portfolio positions can receive return updates."
          );
        }

        // Consistent lock ordering by (userId, id) prevents deadlocks under concurrent writes
        const positions = [...rawPositions].sort((a, b) =>
          a.userId === b.userId
            ? a.id.localeCompare(b.id)
            : a.userId.localeCompare(b.userId)
        );

        const now = new Date();
        const stamp = now.getTime().toString(36);
        let totalCreditedPaise = 0n;

        const computed = positions.map((pos, i) => {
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

          totalCreditedPaise += creditPaise;
          return {
            pos,
            index: i,
            currentValPaise,
            creditPaise,
            newTotalValPaise,
            nextPayoutAt: new Date(
              now.getTime() + pos.plan.settlementMinutes * 60_000
            ),
          };
        });

        // Aggregate per-user wallet deltas so each user wallet is updated once
        const userDeltaMap = new Map<string, bigint>();
        for (const item of computed) {
          userDeltaMap.set(
            item.pos.userId,
            (userDeltaMap.get(item.pos.userId) ?? 0n) + item.creditPaise
          );
        }

        const sortedUserIds = Array.from(userDeltaMap.keys()).sort();
        const runningBalanceByUser = new Map<string, bigint>();

        for (const uid of sortedUserIds) {
          const delta = userDeltaMap.get(uid) ?? 0n;
          const walletAfter = await tx.wallet.upsert({
            where: { userId: uid },
            update: {
              accruedReturns: { increment: delta },
              availableToWithdraw: { increment: delta },
            },
            create: {
              userId: uid,
              investedPrincipal: 0n,
              accruedReturns: delta,
              availableToWithdraw: delta,
            },
            select: { availableToWithdraw: true },
          });
          runningBalanceByUser.set(uid, walletAfter.availableToWithdraw - delta);
        }

        for (const item of computed) {
          await tx.portfolioPosition.update({
            where: { id: item.pos.id },
            data: {
              totalEarnedPaise: { increment: item.creditPaise },
              lastPayoutAt: now,
              nextPayoutAt: item.nextPayoutAt,
            },
          });
        }

        // Batch-insert RETURN transactions and LedgerEntry rows in single multi-row INSERTs
        const createdTransactions = await tx.transaction.createManyAndReturn({
          data: computed.map((item) => ({
            userId: item.pos.userId,
            planId: item.pos.planId,
            type: "RETURN" as const,
            amountPaise: item.creditPaise,
            gatewayOrderId: `int_ret_${stamp}_${item.index}_${Math.random().toString(36).slice(2, 6)}`,
            status: "COMPLETED" as const,
          })),
          select: { id: true },
        });

        const ledgerRows = computed.map((item) => {
          const nextBalance =
            (runningBalanceByUser.get(item.pos.userId) ?? 0n) + item.creditPaise;
          runningBalanceByUser.set(item.pos.userId, nextBalance);
          return {
            userId: item.pos.userId,
            entryType: "CREDIT_RETURN" as const,
            amountPaise: item.creditPaise,
            balanceAfterPaise: nextBalance,
            description: `Yield credited for ${item.pos.plan.name}`,
          };
        });

        await tx.ledgerEntry.createMany({ data: ledgerRows });

        const updates = computed.map((item, idx) => ({
          positionId: item.pos.id,
          clientName: item.pos.user.name ?? item.pos.user.email,
          planName: item.pos.plan.name,
          previousValue: Number(item.currentValPaise) / 100,
          creditAmount: Number(item.creditPaise) / 100,
          newValue: Number(item.newTotalValPaise) / 100,
          transactionId: createdTransactions[idx].id,
        }));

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
