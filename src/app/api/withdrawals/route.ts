import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatInr, inrToPaise, paiseToInr, serializeBigInt } from "@/lib/format";
import {
  guardErrorResponse,
  requireAuth,
  requireVerifiedClient,
} from "@/lib/guards";
import { withdrawalSchema } from "@/lib/validations/finance";

class WithdrawalError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function GET() {
  try {
    const session = await requireAuth();
    const withdrawalRequests = await prisma.withdrawalRequest.findMany({
      where: { userId: session.user.id },
      include: { bankAccount: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      serializeBigInt({
        withdrawalRequests: withdrawalRequests.map((w) => ({
          ...w,
          amount: paiseToInr(w.amountPaise),
        })),
      })
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireVerifiedClient();

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const normalizedBody = body
      ? {
          bankAccountId: body.bankAccountId,
          amountInr:
            typeof body.amountInr === "number"
              ? body.amountInr
              : typeof body.amount === "number"
                ? body.amount
                : undefined,
        }
      : null;

    const parsed = withdrawalSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid withdrawal payload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const amountPaise = inrToPaise(parsed.data.amountInr);

    const created = await prisma.$transaction(
      async (tx) => {
        const bankAccount = await tx.bankAccount.findFirst({
          where: { id: parsed.data.bankAccountId, userId: session.user.id },
        });
        if (!bankAccount) {
          throw new WithdrawalError(404, "Selected bank account not found.");
        }

        const wallet = await tx.wallet.findUnique({
          where: { userId: session.user.id },
        });
        const availablePaise = wallet?.availableToWithdraw ?? 0n;

        if (amountPaise > availablePaise) {
          throw new WithdrawalError(
            400,
            `Requested amount (${formatInr(paiseToInr(amountPaise))}) exceeds available withdrawable balance (${formatInr(paiseToInr(availablePaise))}).`
          );
        }

        const updatedWallet = await tx.wallet.update({
          where: { userId: session.user.id },
          data: {
            availableToWithdraw: { decrement: amountPaise },
          },
        });

        await tx.transaction.create({
          data: {
            userId: session.user.id,
            type: "WITHDRAWAL",
            amountPaise,
            gatewayOrderId: `wdr_req_${Date.now().toString(36)}`,
            status: "PENDING",
          },
        });

        await tx.ledgerEntry.create({
          data: {
            userId: session.user.id,
            entryType: "DEBIT_WITHDRAWAL",
            amountPaise,
            balanceAfterPaise: updatedWallet.availableToWithdraw,
            description: `Withdrawal request to ${bankAccount.bankName}`,
          },
        });

        const withdrawalRequest = await tx.withdrawalRequest.create({
          data: {
            userId: session.user.id,
            amountPaise,
            bankAccountId: bankAccount.id,
            status: "PENDING",
          },
          include: { bankAccount: true },
        });

        return {
          withdrawalRequest: {
            ...withdrawalRequest,
            amount: paiseToInr(withdrawalRequest.amountPaise),
          },
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    return NextResponse.json(serializeBigInt(created), { status: 201 });
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    if (err instanceof WithdrawalError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
