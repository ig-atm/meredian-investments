import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatInr } from "@/lib/format";
import { sendDepositConfirmedEmail } from "@/lib/notifications";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

const webhookPayloadSchema = z.object({
  event: z.string().min(1),
  payload: z
    .object({
      payment: z
        .object({
          entity: z
            .object({
              id: z.string().optional(),
              order_id: z.string().optional(),
              amount: z.number().optional(),
              currency: z.string().optional(),
              notes: z.record(z.string(), z.string()).optional(),
            })
            .passthrough(),
        })
        .optional(),
      order: z
        .object({
          entity: z
            .object({
              id: z.string().optional(),
              amount: z.number().optional(),
              currency: z.string().optional(),
              notes: z.record(z.string(), z.string()).optional(),
            })
            .passthrough(),
        })
        .optional(),
    })
    .passthrough(),
});

const SETTLEMENT_EVENTS = new Set(["payment.captured", "order.paid"]);
const FAILURE_EVENTS = new Set(["payment.failed"]);

export async function POST(request: Request) {
  const webhookSecret = process.env.WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret is not configured." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("x-razorpay-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing x-razorpay-signature header." },
      { status: 401 }
    );
  }

  const rawBody = await request.text();
  const isValidSignature = verifyRazorpayWebhookSignature(
    rawBody,
    signature,
    webhookSecret
  );

  if (!isValidSignature) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = webhookPayloadSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unsupported webhook payload shape." },
      { status: 400 }
    );
  }

  const { event, payload } = parsed.data;
  const isSettlement = SETTLEMENT_EVENTS.has(event);
  const isFailure = FAILURE_EVENTS.has(event);

  if (!isSettlement && !isFailure) {
    return NextResponse.json({ received: true, ignored: true, event });
  }

  const paymentEntity = payload.payment?.entity;
  const orderEntity = payload.order?.entity;
  const orderId = paymentEntity?.order_id ?? orderEntity?.id;
  const paymentId = paymentEntity?.id ?? null;
  const notes = paymentEntity?.notes ?? orderEntity?.notes;

  if (!orderId) {
    return NextResponse.json(
      { error: "Missing order_id in webhook payload." },
      { status: 400 }
    );
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const existingTx = await tx.transaction.findUnique({
        where: { gatewayOrderId: orderId },
      });

      if (!existingTx) {
        return { outcome: "NOT_FOUND" as const };
      }

      if (isFailure) {
        const failedUpdate = await tx.transaction.updateMany({
          where: { id: existingTx.id, status: "PENDING" },
          data: {
            status: "FAILED",
            gatewayPaymentId: paymentId ?? undefined,
          },
        });

        return {
          outcome:
            failedUpdate.count === 0 ? ("IDEMPOTENT" as const) : ("FAILED" as const),
          transactionId: existingTx.id,
        };
      }

      const claimed = await tx.transaction.updateMany({
        where: { id: existingTx.id, status: "PENDING" },
        data: {
          status: "COMPLETED",
          gatewayPaymentId: paymentId ?? undefined,
        },
      });

      if (claimed.count === 0) {
        return {
          outcome: "IDEMPOTENT" as const,
          transactionId: existingTx.id,
        };
      }

      const resolvedPlanId = existingTx.planId ?? notes?.planId ?? null;
      if (!resolvedPlanId) {
        throw new Error(`Unable to resolve investment plan for order ${orderId}`);
      }

      const plan = await tx.investmentPlan.findUniqueOrThrow({
        where: { id: resolvedPlanId },
      });

      const creditPaise = existingTx.amountPaise;
      const nextPayoutAt = new Date(Date.now() + plan.settlementMinutes * 60_000);

      const existingPosition = await tx.portfolioPosition.findFirst({
        where: {
          userId: existingTx.userId,
          planId: resolvedPlanId,
          status: "ACTIVE",
        },
        orderBy: { startedAt: "desc" },
      });

      let positionId: string;
      if (existingPosition) {
        const updated = await tx.portfolioPosition.update({
          where: { id: existingPosition.id },
          data: {
            principalPaise: { increment: creditPaise },
          },
        });
        positionId = updated.id;
      } else {
        const created = await tx.portfolioPosition.create({
          data: {
            userId: existingTx.userId,
            planId: resolvedPlanId,
            principalPaise: creditPaise,
            totalEarnedPaise: 0n,
            status: "ACTIVE",
            nextPayoutAt,
          },
        });
        positionId = created.id;
      }

      const wallet = await tx.wallet.upsert({
        where: { userId: existingTx.userId },
        update: {
          investedPrincipal: { increment: creditPaise },
        },
        create: {
          userId: existingTx.userId,
          investedPrincipal: creditPaise,
          accruedReturns: 0n,
          availableToWithdraw: 0n,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: existingTx.userId,
          entryType: "CREDIT_DEPOSIT",
          amountPaise: creditPaise,
          balanceAfterPaise: wallet.investedPrincipal + wallet.availableToWithdraw,
          description: `Deposit settled for Tier ${plan.tierLevel} (${plan.name})`,
        },
      });

      const user = await tx.user.findUnique({
        where: { id: existingTx.userId },
        select: { name: true, email: true },
      });

      return {
        outcome: "CREDITED" as const,
        transactionId: existingTx.id,
        positionId,
        notify: user
          ? {
              to: user.email,
              investorName: user.name ?? user.email,
              planName: plan.name,
              tierLevel: plan.tierLevel,
              amountFormatted: formatInr(Number(creditPaise) / 100),
              orderId,
            }
          : null,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );

  if (result.outcome === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Transaction not found for gateway order." },
      { status: 404 }
    );
  }

  if (result.outcome === "CREDITED" && "notify" in result && result.notify) {
    await sendDepositConfirmedEmail(result.notify);
  }

  return NextResponse.json({
    received: true,
    event,
    outcome: result.outcome,
    idempotent: result.outcome === "IDEMPOTENT",
    transactionId: result.transactionId,
    positionId: "positionId" in result ? result.positionId : undefined,
  });
}
