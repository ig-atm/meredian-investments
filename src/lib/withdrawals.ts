import { USD_TO_INR_RATE, convertCurrency } from "@/lib/format";

export interface BalancePositionInput {
  currentValue: number;
  status: "ACTIVE" | "MATURED";
}

export interface BalanceWithdrawalInput {
  amount: number;
  status: "PENDING" | "APPROVED" | "DISBURSED" | "REJECTED";
}

export interface UnlinkedPayoutTxInput {
  amount: number;
  currency: string;
  status: "PENDING" | "COMPLETED" | "FAILED";
}

export interface WithdrawableBreakdown {
  unlockedMaturedInr: number;
  lockedActiveInr: number;
  committedWithdrawalsInr: number;
  availableWithdrawableInr: number;
}

export function computeWithdrawableBalanceInr(params: {
  positions: BalancePositionInput[];
  withdrawalRequests: BalanceWithdrawalInput[];
  unlinkedPayoutTransactions: UnlinkedPayoutTxInput[];
}): WithdrawableBreakdown {
  const unlockedMaturedInr = params.positions
    .filter((p) => p.status === "MATURED")
    .reduce((sum, p) => sum + p.currentValue * USD_TO_INR_RATE, 0);

  const lockedActiveInr = params.positions
    .filter((p) => p.status === "ACTIVE")
    .reduce((sum, p) => sum + p.currentValue * USD_TO_INR_RATE, 0);

  const activeRequestsInr = params.withdrawalRequests
    .filter((w) => w.status !== "REJECTED")
    .reduce((sum, w) => sum + w.amount, 0);

  const unlinkedPayoutsInr = params.unlinkedPayoutTransactions
    .filter((tx) => tx.status !== "FAILED")
    .reduce((sum, tx) => sum + convertCurrency(tx.amount, tx.currency, "INR"), 0);

  const committedWithdrawalsInr = activeRequestsInr + unlinkedPayoutsInr;
  const availableWithdrawableInr = Math.max(
    0,
    Number((unlockedMaturedInr - committedWithdrawalsInr).toFixed(2))
  );

  return {
    unlockedMaturedInr: Number(unlockedMaturedInr.toFixed(2)),
    lockedActiveInr: Number(lockedActiveInr.toFixed(2)),
    committedWithdrawalsInr: Number(committedWithdrawalsInr.toFixed(2)),
    availableWithdrawableInr,
  };
}

export function maskAccountNumber(accountNumber: string): string {
  const clean = accountNumber.trim();
  if (clean.length <= 4) return clean;
  return `${"•".repeat(Math.min(6, clean.length - 4))}${clean.slice(-4)}`;
}
