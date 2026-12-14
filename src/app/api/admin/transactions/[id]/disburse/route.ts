import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;

    const outcome = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.transaction.findUnique({ where: { id } });
        if (!existing) {
          return { kind: "NOT_FOUND" as const };
        }
        if (existing.type !== "WITHDRAWAL") {
          return { kind: "NOT_PAYOUT" as const };
        }

        const claimed = await tx.transaction.updateMany({
          where: {
            id,
            type: "WITHDRAWAL",
            status: "PENDING",
          },
          data: {
            status: "COMPLETED",
          },
        });

        if (claimed.count === 0) {
          return { kind: "ALREADY_SETTLED" as const };
        }

        const updated = await tx.transaction.findUniqueOrThrow({ where: { id } });

        await recordAuditLog(tx, {
          actorId: session.user.id,
          action: "PAYOUT_DISBURSED",
          targetId: id,
          metadata: {
            userId: updated.userId,
            amountInr: paiseToInr(updated.amountPaise),
          },
        });

        return { kind: "DISBURSED" as const, transaction: updated };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    if (outcome.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }
    if (outcome.kind === "NOT_PAYOUT") {
      return NextResponse.json(
        { error: "Only WITHDRAWAL transactions can be marked as disbursed." },
        { status: 400 }
      );
    }
    if (outcome.kind === "ALREADY_SETTLED") {
      return NextResponse.json(
        { error: "This payout is already completed or failed." },
        { status: 409 }
      );
    }

    return NextResponse.json(serializeBigInt({ transaction: outcome.transaction }));
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}
