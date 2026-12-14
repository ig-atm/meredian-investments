import type { KycStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { sendKycVerifiedEmail } from "@/lib/notifications";

export class AdminDomainError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AdminDomainError";
    this.status = status;
  }
}

export async function updateClientKycStatus(params: {
  actorId: string;
  userId: string;
  kycStatus: KycStatus;
}) {
  const { actorId, userId, kycStatus } = params;

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      kycStatus: true,
    },
  });

  if (!existing) {
    throw new AdminDomainError(404, "User not found.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: { kycStatus },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        kycStatus: true,
      },
    });

    await recordAuditLog(tx, {
      actorId,
      action: "KYC_STATUS_UPDATED",
      targetId: userId,
      metadata: {
        previousStatus: existing.kycStatus,
        newStatus: user.kycStatus,
      },
    });

    return user;
  });

  if (updated.kycStatus === "VERIFIED" && existing.kycStatus !== "VERIFIED") {
    try {
      await sendKycVerifiedEmail({
        to: updated.email,
        investorName: updated.name ?? updated.email,
      });
    } catch (emailErr) {
      console.error("Failed to send KYC verification email:", emailErr);
    }
  }

  return updated;
}
