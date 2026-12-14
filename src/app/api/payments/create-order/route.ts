import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  USD_TO_INR_RATE,
  formatInr,
  inrToPaise,
  paiseToInr,
  serializeBigInt,
} from "@/lib/format";
import {
  enforceUserOrIpRateLimit,
  guardErrorResponse,
  requireVerifiedClient,
} from "@/lib/guards";
import { sendDepositConfirmedEmail } from "@/lib/notifications";
import {
  PaymentConfigError,
  getRazorpayClient,
  isRazorpayConfigured,
} from "@/lib/razorpay";
import { settleDemoDeposit } from "@/lib/services/finance";
import { createOrderSchema } from "@/lib/validations/finance";

export async function POST(request: Request) {
  try {
    const rateLimited = await enforceUserOrIpRateLimit(
      request,
      "payments:create-order"
    );
    if (rateLimited) return rateLimited;

    const session = await requireVerifiedClient();

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const currency = body?.currency === "USD" ? "USD" : "INR";
    const rawAmount =
      typeof body?.amountInr === "number"
        ? body.amountInr
        : typeof body?.amount === "number"
          ? currency === "USD"
            ? body.amount * USD_TO_INR_RATE
            : body.amount
          : undefined;

    const parsed = createOrderSchema.safeParse({
      planId: body?.planId,
      amountInr: rawAmount,
    });

    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid order request payload.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const plan = await prisma.investmentPlan.findUnique({
      where: { id: parsed.data.planId },
    });

    if (!plan) {
      return NextResponse.json({ error: "Investment plan not found." }, { status: 404 });
    }

    const amountPaise = inrToPaise(parsed.data.amountInr);

    if (amountPaise < plan.minAmountPaise) {
      return NextResponse.json(
        {
          error: `Minimum investment for Tier ${plan.tierLevel} (${plan.name}) is ${formatInr(paiseToInr(plan.minAmountPaise))}.`,
        },
        { status: 400 }
      );
    }

    if (plan.maxAmountPaise !== null && amountPaise > plan.maxAmountPaise) {
      return NextResponse.json(
        {
          error: `Maximum investment for Tier ${plan.tierLevel} (${plan.name}) is ${formatInr(paiseToInr(plan.maxAmountPaise))}. Please select a higher tier.`,
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, email: true, name: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User account not found." }, { status: 401 });
    }

    const amountSubunits =
      currency === "USD" && typeof body?.amount === "number"
        ? Math.round(body.amount * 100)
        : Number(amountPaise);

    // Demo Mode: bypass external Razorpay API when live keys are not configured
    if (!isRazorpayConfigured()) {
      const demoOrderId = `demo_ord_${Date.now().toString(36)}_${crypto
        .randomBytes(4)
        .toString("hex")}`;
      const demoPaymentId = `demo_pay_${crypto.randomBytes(6).toString("hex")}`;

      const settled = await settleDemoDeposit({
        userId: user.id,
        planId: plan.id,
        amountPaise,
        orderId: demoOrderId,
        paymentId: demoPaymentId,
      });

      if (settled.notify) {
        try {
          await sendDepositConfirmedEmail(settled.notify);
        } catch (emailErr) {
          console.error("Failed to send demo deposit confirmation email:", emailErr);
        }
      }

      return NextResponse.json(
        serializeBigInt({
          demoMode: true,
          settled: true,
          orderId: demoOrderId,
          paymentId: demoPaymentId,
          transactionId: settled.transactionId,
          positionId: settled.positionId,
          amount: amountSubunits,
          currency,
          plan: {
            id: plan.id,
            name: plan.name,
          },
          prefill: {
            name: user.name ?? "",
            email: user.email,
          },
        }),
        { status: 201 }
      );
    }

    let razorpay;
    try {
      razorpay = getRazorpayClient();
    } catch (err) {
      if (err instanceof PaymentConfigError) {
        return NextResponse.json({ error: err.message }, { status: 503 });
      }
      throw err;
    }

    const receipt = `inv_${user.id.slice(-8)}_${Date.now().toString(36)}`.slice(0, 40);

    let gatewayOrder;
    try {
      gatewayOrder = await razorpay.orders.create({
        amount: amountSubunits,
        currency,
        receipt,
        notes: {
          userId: user.id,
          planId: plan.id,
          planName: plan.name,
          amountPaise: amountPaise.toString(),
        },
      });
    } catch (err) {
      const gatewayMessage =
        typeof err === "object" &&
        err !== null &&
        "error" in err &&
        typeof (err as { error?: { description?: unknown } }).error?.description === "string"
          ? (err as { error: { description: string } }).error.description
          : "Failed to create order with payment gateway.";

      return NextResponse.json(
        { error: `Payment gateway error: ${gatewayMessage}` },
        { status: 502 }
      );
    }

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        planId: plan.id,
        type: "DEPOSIT",
        amountPaise,
        gatewayOrderId: gatewayOrder.id,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      serializeBigInt({
        demoMode: false,
        settled: false,
        orderId: gatewayOrder.id,
        transactionId: transaction.id,
        amount: gatewayOrder.amount,
        currency: gatewayOrder.currency,
        keyId:
          process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
          process.env.RAZORPAY_KEY_ID?.trim(),
        plan: {
          id: plan.id,
          name: plan.name,
        },
        prefill: {
          name: user.name ?? "",
          email: user.email,
        },
      }),
      { status: 201 }
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}
