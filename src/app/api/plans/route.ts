import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paiseToInr, serializeBigInt } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const plans = await prisma.investmentPlan.findMany({
      orderBy: { tierLevel: "asc" },
    });

    const formattedPlans = plans.map((plan) => ({
      ...plan,
      minAmountInr: paiseToInr(plan.minAmountPaise),
      maxAmountInr:
        plan.maxAmountPaise !== null ? paiseToInr(plan.maxAmountPaise) : null,
    }));

    return NextResponse.json(serializeBigInt({ plans: formattedPlans }));
  } catch (err) {
    console.error("GET /api/plans error:", err);
    return NextResponse.json(
      { error: "Failed to load investment plans" },
      { status: 500 }
    );
  }
}
