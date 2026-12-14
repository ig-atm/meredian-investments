import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export type AuditAction =
  | "KYC_STATUS_UPDATED"
  | "BATCH_RETURN_CREDITED"
  | "NAV_UPDATED"
  | "PAYOUT_DISBURSED"
  | "WITHDRAWAL_APPROVED"
  | "WITHDRAWAL_DISBURSED"
  | "WITHDRAWAL_REJECTED"
  | "CRON_RETURNS_PROCESSED";

export async function recordAuditLog(
  db: DbClient,
  params: {
    actorId: string;
    action: AuditAction;
    targetId: string;
    metadata?: Record<string, unknown>;
  }
) {
  return db.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      targetId: params.targetId,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}
