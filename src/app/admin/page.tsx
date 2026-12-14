import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { AdminConsole } from "@/components/admin/admin-console";
import type {
  AdminAuditLogRecord,
  AdminClientRecord,
  AdminPlanRecord,
  AdminPositionRecord,
  AdminTransactionRecord,
  AdminWithdrawalRecord,
} from "@/types/admin";

export const dynamic = "force-dynamic";

export default async function AdminConsolePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/admin");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/unauthorized");
  }

  const [
    users,
    userPositionStats,
    plans,
    planPositionStats,
    positions,
    transactions,
    withdrawals,
    auditLogs,
  ] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        kycStatus: true,
        createdAt: true,
      },
    }),
    prisma.portfolioPosition.groupBy({
      by: ["userId"],
      _count: { _all: true },
      _sum: { principalPaise: true, totalEarnedPaise: true },
    }),
    prisma.investmentPlan.findMany({
      orderBy: { tierLevel: "asc" },
      select: {
        id: true,
        tierLevel: true,
        name: true,
        cycleRoiBps: true,
        minAmountPaise: true,
      },
    }),
    prisma.portfolioPosition.groupBy({
      by: ["planId", "status"],
      _count: { _all: true },
      _sum: { principalPaise: true, totalEarnedPaise: true },
    }),
    prisma.portfolioPosition.findMany({
      orderBy: { startedAt: "desc" },
      take: 200,
      select: {
        id: true,
        userId: true,
        planId: true,
        principalPaise: true,
        totalEarnedPaise: true,
        startedAt: true,
        status: true,
        user: { select: { name: true, email: true } },
        plan: { select: { name: true } },
      },
    }),
    prisma.transaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        userId: true,
        type: true,
        amountPaise: true,
        gatewayOrderId: true,
        gatewayPaymentId: true,
        status: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
        plan: { select: { name: true } },
      },
    }),
    prisma.withdrawalRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        userId: true,
        amountPaise: true,
        status: true,
        utrNumber: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
        bankAccount: {
          select: {
            bankName: true,
            accountHolderName: true,
            accountNumber: true,
            ifscCode: true,
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        actorId: true,
        action: true,
        targetId: true,
        metadata: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  const userStatsById = new Map(
    userPositionStats.map((stat) => [
      stat.userId,
      {
        count: stat._count._all,
        principalPaise: stat._sum.principalPaise ?? 0n,
        earnedPaise: stat._sum.totalEarnedPaise ?? 0n,
      },
    ])
  );

  const serializedUsers: AdminClientRecord[] = users.map((u) => {
    const stat = userStatsById.get(u.id);
    const totalPrincipalInr = Number(stat?.principalPaise ?? 0n) / 100;
    const totalCurrentInr =
      Number((stat?.principalPaise ?? 0n) + (stat?.earnedPaise ?? 0n)) / 100;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      kycStatus: u.kycStatus,
      kycEntityName: null,
      kycDocumentType: null,
      kycDocumentNumber: null,
      kycSubmittedAt: null,
      emailVerified: null,
      createdAt: u.createdAt.toISOString(),
      positionsCount: stat?.count ?? 0,
      totalPrincipalUsd: totalPrincipalInr / 84.5,
      totalCurrentValueUsd: totalCurrentInr / 84.5,
    };
  });

  const planStatsById = new Map<
    string,
    { activeCount: number; totalCount: number; activeAumPaise: bigint }
  >();
  for (const row of planPositionStats) {
    const entry = planStatsById.get(row.planId) ?? {
      activeCount: 0,
      totalCount: 0,
      activeAumPaise: 0n,
    };
    entry.totalCount += row._count._all;
    if (row.status === "ACTIVE") {
      entry.activeCount += row._count._all;
      entry.activeAumPaise +=
        (row._sum.principalPaise ?? 0n) + (row._sum.totalEarnedPaise ?? 0n);
    }
    planStatsById.set(row.planId, entry);
  }

  const serializedPlans: AdminPlanRecord[] = plans.map((plan) => {
    const stat = planStatsById.get(plan.id);
    const activeAumInr = Number(stat?.activeAumPaise ?? 0n) / 100;
    return {
      id: plan.id,
      name: plan.name,
      description: null,
      riskLevel: plan.tierLevel <= 3 ? "LOW" : plan.tierLevel <= 6 ? "MODERATE" : "HIGH",
      expectedRoiPercent: plan.cycleRoiBps / 100,
      lockInMonths: 0,
      minAmount: Number(plan.minAmountPaise) / 100,
      activePositionsCount: stat?.activeCount ?? 0,
      totalPositionsCount: stat?.totalCount ?? 0,
      activeAumUsd: activeAumInr / 84.5,
    };
  });

  const serializedPositions: AdminPositionRecord[] = positions.map((pos) => ({
    id: pos.id,
    userId: pos.userId,
    clientName: pos.user.name ?? pos.user.email,
    clientEmail: pos.user.email,
    planId: pos.planId,
    planName: pos.plan.name,
    principalAmount: Number(pos.principalPaise) / 100,
    currentValue: Number(pos.principalPaise + pos.totalEarnedPaise) / 100,
    startDate: pos.startedAt.toISOString(),
    status: pos.status,
  }));

  const serializedTransactions: AdminTransactionRecord[] = transactions.map((tx) => ({
    id: tx.id,
    userId: tx.userId,
    clientName: tx.user.name ?? tx.user.email,
    clientEmail: tx.user.email,
    planName: tx.plan?.name ?? null,
    type: tx.type,
    amount: Number(tx.amountPaise) / 100,
    baseAmountUsd: Number(tx.amountPaise) / 100 / 84.5,
    currency: "INR",
    gatewayOrderId: tx.gatewayOrderId,
    gatewayPaymentId: tx.gatewayPaymentId,
    status: tx.status,
    createdAt: tx.createdAt.toISOString(),
  }));

  const serializedWithdrawals: AdminWithdrawalRecord[] = withdrawals.map((w) => ({
    id: w.id,
    userId: w.userId,
    clientName: w.user.name ?? w.user.email,
    clientEmail: w.user.email,
    amount: Number(w.amountPaise) / 100,
    status: w.status,
    utrNumber: w.utrNumber,
    adminNote: null,
    createdAt: w.createdAt.toISOString(),
    bankAccount: w.bankAccount,
  }));

  const serializedAuditLogs: AdminAuditLogRecord[] = auditLogs.map((log) => ({
    id: log.id,
    actorId: log.actorId,
    actorName: log.actor.name ?? log.actor.email,
    actorEmail: log.actor.email,
    action: log.action,
    targetId: log.targetId,
    metadata: log.metadata ? JSON.stringify(log.metadata) : null,
    timestamp: log.createdAt.toISOString(),
  }));

  return (
    <AdminConsole
      users={serializedUsers}
      plans={serializedPlans}
      positions={serializedPositions}
      transactions={serializedTransactions}
      withdrawals={serializedWithdrawals}
      auditLogs={serializedAuditLogs}
    />
  );
}
