import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { ClientDashboard } from "@/components/dashboard/client-dashboard";
import type {
  SerializedPlan,
  SerializedPosition,
  SerializedTransaction,
} from "@/lib/portfolio-analytics";

export const dynamic = "force-dynamic";

export default async function ClientDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ planId?: string; amount?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard");
  }

  const resolvedSearchParams = await searchParams;
  const initialPlanId = resolvedSearchParams.planId?.trim() || undefined;
  const parsedAmountParam = Number(resolvedSearchParams.amount);
  const initialAmountInr =
    Number.isFinite(parsedAmountParam) && parsedAmountParam > 0
      ? parsedAmountParam
      : undefined;

  const [user, positions, transactions, plans] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        kycStatus: true,
        createdAt: true,
      },
    }),
    prisma.portfolioPosition.findMany({
      where: { userId: session.user.id },
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        planId: true,
        principalPaise: true,
        totalEarnedPaise: true,
        startedAt: true,
        status: true,
        plan: {
          select: {
            id: true,
            tierLevel: true,
            name: true,
            cycleRoiBps: true,
            minAmountPaise: true,
            maxAmountPaise: true,
            badgeText: true,
            settlementMinutes: true,
          },
        },
      },
    }),
    prisma.transaction.findMany({
      where: { userId: session.user.id },
      take: 250,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        type: true,
        amountPaise: true,
        gatewayOrderId: true,
        status: true,
        createdAt: true,
        plan: {
          select: {
            id: true,
            tierLevel: true,
            name: true,
            settlementMinutes: true,
            cycleRoiBps: true,
          },
        },
      },
    }),
    prisma.investmentPlan.findMany({
      orderBy: { tierLevel: "asc" },
      select: {
        id: true,
        tierLevel: true,
        name: true,
        cycleRoiBps: true,
        minAmountPaise: true,
        maxAmountPaise: true,
        badgeText: true,
        settlementMinutes: true,
      },
    }),
  ]);

  if (!user) {
    redirect("/login");
  }

  const serializedPlans: SerializedPlan[] = plans.map((plan) => ({
    id: plan.id,
    tierLevel: plan.tierLevel,
    name: plan.name,
    description: null,
    expectedRoiPercent: plan.cycleRoiBps / 100,
    lockInMonths: 0,
    minAmount: Number(plan.minAmountPaise) / 100,
    maxAmount: plan.maxAmountPaise !== null ? Number(plan.maxAmountPaise) / 100 : null,
    badgeText: plan.badgeText,
    payoutFrequency: `${plan.settlementMinutes} Min`,
    riskLevel: plan.tierLevel <= 3 ? "LOW" : plan.tierLevel <= 6 ? "MODERATE" : "HIGH",
  }));

  const serializedPositions: SerializedPosition[] = positions.map((pos) => {
    const principalInr = Number(pos.principalPaise) / 100;
    const earnedInr = Number(pos.totalEarnedPaise) / 100;
    return {
      id: pos.id,
      planId: pos.planId,
      principalAmount: principalInr / 84.5,
      currentValue: (principalInr + earnedInr) / 84.5,
      startDate: pos.startedAt.toISOString(),
      status: pos.status,
      plan: {
        id: pos.plan.id,
        tierLevel: pos.plan.tierLevel,
        name: pos.plan.name,
        description: null,
        expectedRoiPercent: pos.plan.cycleRoiBps / 100,
        lockInMonths: 0,
        minAmount: Number(pos.plan.minAmountPaise) / 100,
        maxAmount:
          pos.plan.maxAmountPaise !== null ? Number(pos.plan.maxAmountPaise) / 100 : null,
        badgeText: pos.plan.badgeText,
        payoutFrequency: `${pos.plan.settlementMinutes} Min`,
        riskLevel:
          pos.plan.tierLevel <= 3 ? "LOW" : pos.plan.tierLevel <= 6 ? "MODERATE" : "HIGH",
      },
    };
  });

  const serializedTransactions: SerializedTransaction[] = transactions.map((tx) => ({
    id: tx.id,
    type: tx.type,
    amount: Number(tx.amountPaise) / 100,
    currency: "INR",
    gatewayOrderId: tx.gatewayOrderId,
    status: tx.status,
    createdAt: tx.createdAt.toISOString(),
    plan: tx.plan
      ? {
          id: tx.plan.id,
          tierLevel: tx.plan.tierLevel,
          name: tx.plan.name,
          lockInMonths: 0,
          expectedRoiPercent: tx.plan.cycleRoiBps / 100,
        }
      : null,
  }));

  return (
    <ClientDashboard
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        kycStatus: user.kycStatus,
        createdAt: user.createdAt.toISOString(),
      }}
      positions={serializedPositions}
      transactions={serializedTransactions}
      plans={serializedPlans}
      initialPlanId={initialPlanId}
      initialAmountInr={initialAmountInr}
      demoPaymentMode={!isRazorpayConfigured()}
    />
  );
}
