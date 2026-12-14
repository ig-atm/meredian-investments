import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { computeCyclePayoutPaise, creditCycleReturn } from "@/lib/services/finance";

export const dynamic = "force-dynamic";

const BATCH_LIMIT = 100;

function isAuthorizedCronRequest(request: Request, secret: string): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const providedToken = authHeader.slice("Bearer ".length).trim();
  if (!providedToken) {
    return false;
  }

  const expectedBuffer = Buffer.from(secret, "utf8");
  const providedBuffer = Buffer.from(providedToken, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, providedBuffer);
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on the server" },
      { status: 500 }
    );
  }

  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const dryRun = url.searchParams.get("dryRun") === "true";
    const now = new Date();

    const duePositions = await prisma.portfolioPosition.findMany({
      where: {
        status: "ACTIVE",
        nextPayoutAt: { lte: now },
      },
      orderBy: [{ nextPayoutAt: "asc" }, { id: "asc" }],
      take: BATCH_LIMIT,
      select: {
        id: true,
        userId: true,
        planId: true,
        principalPaise: true,
        nextPayoutAt: true,
        plan: {
          select: {
            id: true,
            tierLevel: true,
            name: true,
            cycleRoiBps: true,
            settlementMinutes: true,
          },
        },
      },
    });

    if (dryRun) {
      let totalDuePaise = BigInt(0);
      const previewPositions = duePositions.map((position) => {
        const payoutPaise = computeCyclePayoutPaise(
          position.principalPaise,
          position.plan.cycleRoiBps
        );
        totalDuePaise += payoutPaise;

        return {
          positionId: position.id,
          userId: position.userId,
          planId: position.planId,
          tierLevel: position.plan.tierLevel,
          planName: position.plan.name,
          principalPaise: position.principalPaise,
          payoutPaise,
          payoutInr: paiseToInr(payoutPaise),
          nextPayoutAt: position.nextPayoutAt,
        };
      });

      return NextResponse.json(
        serializeBigInt({
          dryRun: true,
          checkedAt: now.toISOString(),
          dueCount: duePositions.length,
          totalDuePaise,
          totalDueInr: paiseToInr(totalDuePaise),
          positions: previewPositions,
        })
      );
    }

    const credited: Array<{
      positionId: string;
      userId: string;
      planId: string;
      tierLevel: number;
      payoutPaise: bigint;
      nextPayoutAt: Date;
    }> = [];
    const errors: Array<{ positionId: string; error: string }> = [];

    let totalCreditedPaise = BigInt(0);
    let skippedCount = 0;

    for (const position of duePositions) {
      try {
        const result = await creditCycleReturn(position.id);
        if (result) {
          credited.push(result);
          totalCreditedPaise += result.payoutPaise;
        } else {
          skippedCount += 1;
        }
      } catch (err) {
        errors.push({
          positionId: position.id,
          error: err instanceof Error ? err.message : "Failed to credit position",
        });
      }
    }

    const adminUser = await prisma.user.findFirst({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (adminUser) {
      await recordAuditLog(prisma, {
        actorId: adminUser.id,
        action: "CRON_RETURNS_PROCESSED",
        targetId: "batch",
        metadata: serializeBigInt({
          dueCount: duePositions.length,
          processedCount: credited.length,
          skippedCount,
          errorCount: errors.length,
          totalCreditedPaise,
          totalCreditedInr: paiseToInr(totalCreditedPaise),
          executedAt: now.toISOString(),
        }),
      });
    }

    return NextResponse.json(
      serializeBigInt({
        dryRun: false,
        checkedAt: now.toISOString(),
        dueCount: duePositions.length,
        processedCount: credited.length,
        skippedCount,
        errorCount: errors.length,
        totalCreditedPaise,
        totalCreditedInr: paiseToInr(totalCreditedPaise),
        auditLogged: Boolean(adminUser),
        payouts: credited,
        errors,
      })
    );
  } catch (err) {
    console.error("POST /api/cron/process-returns error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
