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
    const cursor = searchParams.get("cursor")?.trim() || null;
    const rawLimit = Number(searchParams.get("limit") ?? "50");
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(200, Math.floor(rawLimit))
        : 50;
    const status = parseWithdrawalStatus(rawStatus);

    if (rawStatus && !status) {
      return NextResponse.json(
        { error: "Invalid withdrawal status filter" },
        { status: 400 }
      );
    }

    const rows = await prisma.withdrawalRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit + 1,
      select: {
        id: true,
        userId: true,
        bankAccountId: true,
        amountPaise: true,
        status: true,
        utrNumber: true,
        createdAt: true,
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

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

    const withdrawalRequests = items.map((row) => ({
      ...row,
      amountInr: paiseToInr(row.amountPaise),
      maskedAccountNumber: maskAccountNumber(row.bankAccount.accountNumber),
    }));

    return NextResponse.json(
      serializeBigInt({
        withdrawalRequests,
        pagination: {
          limit,
          hasMore,
          nextCursor,
        },
      })
    );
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
