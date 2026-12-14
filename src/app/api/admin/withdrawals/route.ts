import { NextResponse } from "next/server";
import { WithdrawalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAdmin } from "@/lib/guards";
import { maskAccountNumber } from "@/lib/withdrawals";

export const dynamic = "force-dynamic";

function parseWithdrawalStatus(value: string | null): WithdrawalStatus | null {
  if (!value) return null;
  if (
    value === WithdrawalStatus.PENDING ||
    value === WithdrawalStatus.APPROVED ||
    value === WithdrawalStatus.DISBURSED ||
    value === WithdrawalStatus.REJECTED
  ) {
    return value;
  }
  return null;
}

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status")?.trim() || null;
    const status = parseWithdrawalStatus(rawStatus);

    if (rawStatus && !status) {
      return NextResponse.json(
        { error: "Invalid withdrawal status filter" },
        { status: 400 }
      );
    }

    const rows = await prisma.withdrawalRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            kycStatus: true,
          },
        },
        bankAccount: {
          select: {
            id: true,
            accountHolderName: true,
            accountNumber: true,
            ifscCode: true,
            bankName: true,
            isVerified: true,
          },
        },
      },
    });

    const withdrawalRequests = rows.map((row) => ({
      ...row,
      amountInr: paiseToInr(row.amountPaise),
      maskedAccountNumber: maskAccountNumber(row.bankAccount.accountNumber),
    }));

    return NextResponse.json(serializeBigInt({ withdrawalRequests }));
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    console.error("GET /api/admin/withdrawals error:", err);
    return NextResponse.json(
      { error: "Failed to load withdrawal requests" },
      { status: 500 }
    );
  }
}
