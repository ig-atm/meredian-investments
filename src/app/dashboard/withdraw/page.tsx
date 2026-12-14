import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  WithdrawConsole,
  type SerializedBankAccount,
  type SerializedWithdrawalRequest,
} from "@/components/dashboard/withdraw-console";

export const dynamic = "force-dynamic";

export default async function WithdrawPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard/withdraw");
  }

  const [user, wallet, bankAccounts, withdrawalRequests, committedWithdrawalsAgg] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, kycStatus: true },
      }),
      prisma.wallet.findUnique({
        where: { userId: session.user.id },
        select: { availableToWithdraw: true, investedPrincipal: true },
      }),
      prisma.bankAccount.findMany({
        where: { userId: session.user.id },
        orderBy: { id: "desc" },
        select: {
          id: true,
          accountHolderName: true,
          accountNumber: true,
          ifscCode: true,
          bankName: true,
          isVerified: true,
        },
      }),
      prisma.withdrawalRequest.findMany({
        where: { userId: session.user.id },
        take: 50,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          amountPaise: true,
          status: true,
          utrNumber: true,
          createdAt: true,
          bankAccount: {
            select: { bankName: true, accountNumber: true, ifscCode: true },
          },
        },
      }),
      prisma.withdrawalRequest.aggregate({
        where: {
          userId: session.user.id,
          status: { not: "REJECTED" },
        },
        _sum: { amountPaise: true },
      }),
    ]);

  if (!user) {
    redirect("/login");
  }

  const availableWithdrawableInr = Number(wallet?.availableToWithdraw ?? 0n) / 100;
  const lockedActiveInr = Number(wallet?.investedPrincipal ?? 0n) / 100;
  const committedWithdrawalsInr =
    Number(committedWithdrawalsAgg._sum.amountPaise ?? 0n) / 100;

  const balance = {
    unlockedMaturedInr: availableWithdrawableInr + committedWithdrawalsInr,
    lockedActiveInr,
    committedWithdrawalsInr,
    availableWithdrawableInr,
  };

  const serializedBanks: SerializedBankAccount[] = bankAccounts.map((b) => ({
    id: b.id,
    accountHolderName: b.accountHolderName,
    accountNumber: b.accountNumber,
    ifscCode: b.ifscCode,
    bankName: b.bankName,
    isVerified: b.isVerified,
    createdAt: new Date().toISOString(),
  }));

  const serializedWithdrawals: SerializedWithdrawalRequest[] =
    withdrawalRequests.map((w) => ({
      id: w.id,
      amount: Number(w.amountPaise) / 100,
      status: w.status,
      utrNumber: w.utrNumber,
      adminNote: null,
      createdAt: w.createdAt.toISOString(),
      bankAccount: w.bankAccount,
    }));

  return (
    <WithdrawConsole
      kycStatus={user.kycStatus}
      balance={balance}
      bankAccounts={serializedBanks}
      withdrawalRequests={serializedWithdrawals}
    />
  );
}
