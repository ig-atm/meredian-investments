import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { formatInr, paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";
import { sendWithdrawalDisbursedEmail } from "@/lib/notifications";
import { adminDisburseSchema } from "@/lib/validations/finance";
import { maskAccountNumber } from "@/lib/withdrawals";

class WithdrawalAdminError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdmin();
    const { id } = await context.params;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const mappedStatus =
      typeof body?.status === "string"
        ? body.status
        : body?.action === "APPROVE"
          ? "APPROVED"
          : body?.action === "DISBURSE"
            ? "DISBURSED"
            : body?.action === "REJECT"
              ? "REJECTED"
              : undefined;

    const parsed = adminDisburseSchema.safeParse({
      withdrawalId: id,
      status: mappedStatus,
      utrNumber: typeof body?.utrNumber === "string" ? body.utrNumber : undefined,
    });

    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message ?? "Invalid withdrawal action payload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const { status: nextStatus, utrNumber } = parsed.data;

    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.withdrawalRequest.findUnique({
          where: { id },
          include: {
            user: { select: { id: true, name: true, email: true } },
            bankAccount: true,
          },
        });

        if (!existing) {
          throw new WithdrawalAdminError(404, "Withdrawal request not found.");
        }

        if (existing.status === "DISBURSED" || existing.status === "REJECTED") {
          throw new WithdrawalAdminError(
            409,
            `Withdrawal request is already finalized (${existing.status}).`
          );
        }

        if (nextStatus === "APPROVED" && existing.status !== "PENDING") {
          throw new WithdrawalAdminError(
            409,
            "Only PENDING withdrawal requests can be approved."
          );
        }

        const updated = await tx.withdrawalRequest.update({
          where: { id },
          data: {
            status: nextStatus,
            utrNumber: nextStatus === "DISBURSED" ? utrNumber : existing.utrNumber,
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
            bankAccount: true,
          },
        });

        if (nextStatus === "REJECTED") {
          const refundedWallet = await tx.wallet.update({
            where: { userId: existing.userId },
            data: { availableToWithdraw: { increment: existing.amountPaise } },
          });

          await tx.ledgerEntry.create({
            data: {
              userId: existing.userId,
              entryType: "CREDIT_RETURN",
              amountPaise: existing.amountPaise,
              balanceAfterPaise: refundedWallet.availableToWithdraw,
              description: `Refund for rejected withdrawal (${existing.id})`,
            },
          });
        }

        if (nextStatus === "DISBURSED" || nextStatus === "REJECTED") {
          const matchingWithdrawalTx = await tx.transaction.findFirst({
            where: {
              userId: existing.userId,
              type: "WITHDRAWAL",
              amountPaise: existing.amountPaise,
              status: "PENDING",
            },
            orderBy: { createdAt: "asc" },
          });

          if (matchingWithdrawalTx) {
            await tx.transaction.update({
              where: { id: matchingWithdrawalTx.id },
              data: {
                status: nextStatus === "DISBURSED" ? "COMPLETED" : "FAILED",
              },
            });
          }
        }

        const auditAction =
          nextStatus === "APPROVED"
            ? "WITHDRAWAL_APPROVED"
            : nextStatus === "DISBURSED"
              ? "WITHDRAWAL_DISBURSED"
              : "WITHDRAWAL_REJECTED";

        await recordAuditLog(tx, {
          actorId: session.user.id,
          action: auditAction,
          targetId: existing.id,
          metadata: {
            userId: existing.userId,
            amountInr: paiseToInr(existing.amountPaise),
            utrNumber: nextStatus === "DISBURSED" ? utrNumber : undefined,
          },
        });

        return updated;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    if (result.status === "DISBURSED" && result.utrNumber) {
      try {
        await sendWithdrawalDisbursedEmail({
          to: result.user.email,
          investorName: result.user.name ?? result.user.email,
          amountFormatted: formatInr(paiseToInr(result.amountPaise)),
          bankName: result.bankAccount.bankName,
          maskedAccount: maskAccountNumber(result.bankAccount.accountNumber),
          utrNumber: result.utrNumber,
        });
      } catch (emailErr) {
        console.error("Failed to send withdrawal disbursed email:", emailErr);
      }
    }

    return NextResponse.json(
      serializeBigInt({
        withdrawalRequest: {
          ...result,
          amount: paiseToInr(result.amountPaise),
          amountInr: paiseToInr(result.amountPaise),
        },
      })
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    if (err instanceof WithdrawalAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
