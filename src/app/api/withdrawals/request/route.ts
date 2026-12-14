import { NextResponse } from "next/server";
import {
  enforceUserOrIpRateLimit,
  requireAuth,
  guardErrorResponse,
} from "@/lib/guards";
import { withdrawalSchema } from "@/lib/validations/finance";
import { inrToPaise, paiseToInr, serializeBigInt } from "@/lib/format";
import {
  createWithdrawalHold,
  FinanceDomainError,
} from "@/lib/services/finance";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rateLimited = await enforceUserOrIpRateLimit(
      request,
      "withdrawals:request"
    );
    if (rateLimited) return rateLimited;

    const session = await requireAuth();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = withdrawalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const amountPaise = inrToPaise(parsed.data.amountInr);
    const result = await createWithdrawalHold({
      userId: session.user.id,
      bankAccountId: parsed.data.bankAccountId,
      amountPaise,
    });

    return NextResponse.json(
      serializeBigInt({
        withdrawalRequest: {
          ...result.withdrawalRequest,
          amountInr: paiseToInr(result.withdrawalRequest.amountPaise),
        },
        transaction: {
          ...result.transaction,
          amountInr: paiseToInr(result.transaction.amountPaise),
        },
        wallet: {
          ...result.wallet,
          investedPrincipalInr: paiseToInr(result.wallet.investedPrincipal),
          accruedReturnsInr: paiseToInr(result.wallet.accruedReturns),
          availableToWithdrawInr: paiseToInr(result.wallet.availableToWithdraw),
        },
      }),
      { status: 201 }
    );
  } catch (err) {
    const guardResponse = guardErrorResponse(err);
    if (guardResponse) return guardResponse;

    if (err instanceof FinanceDomainError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }

    console.error("POST /api/withdrawals/request error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
