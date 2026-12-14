import { NextResponse } from "next/server";
import { LedgerEntryType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, guardErrorResponse } from "@/lib/guards";
import { paiseToInr, serializeBigInt } from "@/lib/format";

export const dynamic = "force-dynamic";

function parseEntryType(value: string | null): LedgerEntryType | null {
  if (!value) return null;
  if (
    value === LedgerEntryType.CREDIT_DEPOSIT ||
    value === LedgerEntryType.CREDIT_RETURN ||
    value === LedgerEntryType.DEBIT_WITHDRAWAL
  ) {
    return value;
  }
  return null;
}

export async function GET(request: Request) {
  try {
    const session = await requireAuth();
    const userId = session.user.id;

    const { searchParams } = new URL(request.url);
    const rawPage = Number(searchParams.get("page") ?? "1");
    const rawLimit = Number(searchParams.get("limit") ?? "20");
    const rawEntryType = searchParams.get("entryType")?.trim() || null;
    const entryType = parseEntryType(rawEntryType);

    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(100, Math.floor(rawLimit))
        : 20;

    if (rawEntryType && !entryType) {
      return NextResponse.json(
        { error: "Invalid entryType filter" },
        { status: 400 }
      );
    }

    const where: Prisma.LedgerEntryWhereInput = {
      userId,
      ...(entryType ? { entryType } : {}),
    };

    const skip = (page - 1) * limit;

    const [entries, total] = await prisma.$transaction([
      prisma.ledgerEntry.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.ledgerEntry.count({ where }),
    ]);

    const formattedEntries = entries.map((entry) => ({
      ...entry,
      amountInr: paiseToInr(entry.amountPaise),
      balanceAfterInr: paiseToInr(entry.balanceAfterPaise),
    }));

    return NextResponse.json(
      serializeBigInt({
        entries: formattedEntries,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      })
    );
  } catch (err) {
    const guardResponse = guardErrorResponse(err);
    if (guardResponse) return guardResponse;
    console.error("GET /api/dashboard/ledger error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
