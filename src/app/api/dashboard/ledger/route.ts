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
    const cursor = searchParams.get("cursor")?.trim() || null;
    const rawPage = searchParams.get("page");
    const parsedPage = Number(rawPage ?? "1");
    const rawLimit = Number(searchParams.get("limit") ?? "20");
    const rawEntryType = searchParams.get("entryType")?.trim() || null;
    const entryType = parseEntryType(rawEntryType);

    const page =
      Number.isFinite(parsedPage) && parsedPage >= 1
        ? Math.floor(parsedPage)
        : 1;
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

    const orderBy: Prisma.LedgerEntryOrderByWithRelationInput[] = [
      { createdAt: "desc" },
      { id: "desc" },
    ];

    // Prefer O(1) keyset cursor pagination unless legacy ?page= offset is explicitly used without cursor
    const useCursorMode = Boolean(cursor) || rawPage === null;

    if (useCursorMode) {
      const rows = await prisma.ledgerEntry.findMany({
        where,
        orderBy,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        take: limit + 1,
        select: {
          id: true,
          userId: true,
          entryType: true,
          amountPaise: true,
          balanceAfterPaise: true,
          description: true,
          createdAt: true,
        },
      });

      const hasMore = rows.length > limit;
      const items = hasMore ? rows.slice(0, limit) : rows;
      const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

      return NextResponse.json(
        serializeBigInt({
          entries: items.map((entry) => ({
            ...entry,
            amountInr: paiseToInr(entry.amountPaise),
            balanceAfterInr: paiseToInr(entry.balanceAfterPaise),
          })),
          pagination: {
            mode: "cursor",
            limit,
            hasMore,
            nextCursor,
          },
        })
      );
    }

    const skip = (page - 1) * limit;

    const [entries, total] = await prisma.$transaction([
      prisma.ledgerEntry.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          entryType: true,
          amountPaise: true,
          balanceAfterPaise: true,
          description: true,
          createdAt: true,
        },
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
          mode: "offset",
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          nextCursor:
            formattedEntries.length === limit
              ? formattedEntries[formattedEntries.length - 1]?.id ?? null
              : null,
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
