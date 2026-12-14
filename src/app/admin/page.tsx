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

  const [users, plans, positions, transactions, withdrawals, auditLogs] =
    await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        include: {
          portfolioPositions: {
            select: { principalPaise: true, totalEarnedPaise: true },
          },
          _count: {
            select: { portfolioPositions: true },
          },
        },
      }),
      prisma.investmentPlan.findMany({
        orderBy: { tierLevel: "asc" },
        include: {
          portfolioPositions: {
            select: { principalPaise: true, totalEarnedPaise: true, status: true },
          },
        },
      }),
      prisma.portfolioPosition.findMany({
        orderBy: { startedAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          plan: { select: { name: true } },
        },
      }),
      prisma.transaction.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          plan: { select: { name: true } },
        },
      }),
      prisma.withdrawalRequest.findMany({
        orderBy: { createdAt: "desc" },
        include: {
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
        include: {
          actor: { select: { name: true, email: true } },
        },
      }),
    ]);

  const serializedUsers: AdminClientRecord[] = users.map((u) => {
    const totalPrincipalInr = u.portfolioPositions.reduce(
      (sum, p) => sum + Number(p.principalPaise) / 100,
      0
    );
    const totalCurrentInr = u.portfolioPositions.reduce(
      (sum, p) => sum + Number(p.principalPaise + p.totalEarnedPaise) / 100,
      0
    );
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
      positionsCount: u._count.portfolioPositions,
      totalPrincipalUsd: totalPrincipalInr / 84.5,
      totalCurrentValueUsd: totalCurrentInr / 84.5,
    };
  });

  const serializedPlans: AdminPlanRecord[] = plans.map((plan) => {
    const active = plan.portfolioPositions.filter((p) => p.status === "ACTIVE");
    const activeAumInr = active.reduce(
      (sum, p) => sum + Number(p.principalPaise + p.totalEarnedPaise) / 100,
      0
    );
    return {
      id: plan.id,
      name: plan.name,
      description: null,
      riskLevel: plan.tierLevel <= 3 ? "LOW" : plan.tierLevel <= 6 ? "MODERATE" : "HIGH",
      expectedRoiPercent: plan.cycleRoiBps / 100,
      lockInMonths: 0,
      minAmount: Number(plan.minAmountPaise) / 100,
      activePositionsCount: active.length,
      totalPositionsCount: plan.portfolioPositions.length,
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
