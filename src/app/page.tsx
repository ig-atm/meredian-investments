import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ObsidianLanding } from "@/components/landing/obsidian-landing";
import type { SerializedPlan } from "@/lib/portfolio-analytics";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [session, plans, positionStats] = await Promise.all([
    auth(),
    prisma.investmentPlan.findMany({
      orderBy: { tierLevel: "asc" },
    }),
    prisma.portfolioPosition.aggregate({
      _sum: { principalPaise: true, totalEarnedPaise: true },
      _count: { _all: true },
    }),
  ]);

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

  const totalAumPaise =
    (positionStats._sum.principalPaise ?? 0n) +
    (positionStats._sum.totalEarnedPaise ?? 0n);
  const totalAumUsd = Number(totalAumPaise) / 100 / 84.5;
  const activePositionsCount = positionStats._count._all ?? 0;
  const isAuthenticated = Boolean(session?.user);
  const portalHref = session?.user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <ObsidianLanding
      plans={serializedPlans}
      totalAumUsd={totalAumUsd}
      activePositionsCount={activePositionsCount}
      isAuthenticated={isAuthenticated}
      portalHref={portalHref}
    />
  );
}
