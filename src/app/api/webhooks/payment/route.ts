import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendDepositConfirmedEmail } from "@/lib/notifications";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { settleExistingDepositTransaction } from "@/lib/services/finance";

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

  if (isFailure) {
    const existingTx = await prisma.transaction.findUnique({
      where: { gatewayOrderId: orderId },
      select: { id: true },
    });

    if (!existingTx) {
      return NextResponse.json(
        { error: "Transaction not found for gateway order." },
        { status: 404 }
      );
    }

    const failedUpdate = await prisma.transaction.updateMany({
      where: { id: existingTx.id, status: "PENDING" },
      data: {
        status: "FAILED",
        gatewayPaymentId: paymentId ?? undefined,
      },
    });

    return NextResponse.json({
      received: true,
      event,
      outcome: failedUpdate.count === 0 ? "IDEMPOTENT" : "FAILED",
      idempotent: failedUpdate.count === 0,
      transactionId: existingTx.id,
    });
  }

  const result = await settleExistingDepositTransaction({
    orderId,
    paymentId,
    fallbackPlanId: notes?.planId ?? null,
  });

  if (result.outcome === "NOT_FOUND") {
    return NextResponse.json(
      { error: "Transaction not found for gateway order." },
      { status: 404 }
    );
  }

  if (result.outcome === "CREDITED" && result.notify) {
    try {
      await sendDepositConfirmedEmail(result.notify);
    } catch (emailErr) {
      console.error("Failed to send deposit confirmation email:", emailErr);
    }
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
