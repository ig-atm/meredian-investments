import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";
import { guardErrorResponse, requireAuth } from "@/lib/guards";

export async function GET(request: Request) {
  try {
    const session = await requireAuth();

    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("orderId")?.trim();
    if (!orderId) {
      return NextResponse.json({ error: "Missing orderId query param." }, { status: 400 });
    }

    const transaction = await prisma.transaction.findFirst({
      where: {
        gatewayOrderId: orderId,
        userId: session.user.id,
      },
      select: {
        id: true,
        gatewayOrderId: true,
        status: true,
        amountPaise: true,
        createdAt: true,
      },
    });

    if (!transaction) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json(
      serializeBigInt({
        transaction: {
          ...transaction,
          amount: paiseToInr(transaction.amountPaise),
          currency: "INR",
        },
      })
    );
  } catch (err) {
    const guardRes = guardErrorResponse(err);
    if (guardRes) return guardRes;
    throw err;
  }
}
