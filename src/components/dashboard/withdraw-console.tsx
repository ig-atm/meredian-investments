"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Landmark,
  Loader2,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatInr } from "@/lib/format";
import { maskAccountNumber, type WithdrawableBreakdown } from "@/lib/withdrawals";
import type { KycStatus, WithdrawalStatus } from "@/types/domain";

export interface SerializedBankAccount {
  id: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  isVerified: boolean;
  createdAt: string;
}

export interface SerializedWithdrawalRequest {
  id: string;
  amount: number;
  status: WithdrawalStatus;
  utrNumber: string | null;
  adminNote: string | null;
  createdAt: string;
  bankAccount: {
    bankName: string;
    accountNumber: string;
    ifscCode: string;
  };
}

interface WithdrawConsoleProps {
  kycStatus: KycStatus;
  balance: WithdrawableBreakdown;
  bankAccounts: SerializedBankAccount[];
  withdrawalRequests: SerializedWithdrawalRequest[];
}

const WITHDRAWAL_BADGE: Record<
  WithdrawalStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  PENDING: "secondary",
  APPROVED: "outline",
  DISBURSED: "default",
  REJECTED: "destructive",
};

export function WithdrawConsole({
  kycStatus,
  balance,
  bankAccounts,
  withdrawalRequests,
}: WithdrawConsoleProps) {
  const router = useRouter();
  const [selectedBankId, setSelectedBankId] = React.useState<string>(
    bankAccounts[0]?.id ?? ""
  );
  const [withdrawAmount, setWithdrawAmount] = React.useState<string>("");
  const [withdrawError, setWithdrawError] = React.useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = React.useState<string | null>(null);
  const [isWithdrawing, setIsWithdrawing] = React.useState(false);

  // Add Bank Account state
  const [holderName, setHolderName] = React.useState("");
  const [bankName, setBankName] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");
  const [ifscCode, setIfscCode] = React.useState("");
  const [bankError, setBankError] = React.useState<string | null>(null);
  const [bankSuccess, setBankSuccess] = React.useState<string | null>(null);
  const [isSavingBank, setIsSavingBank] = React.useState(false);

  React.useEffect(() => {
    if (!selectedBankId && bankAccounts.length > 0) {
      setSelectedBankId(bankAccounts[0].id);
    }
  }, [bankAccounts, selectedBankId]);

  const isKycVerified = kycStatus === "VERIFIED";

  async function handleSaveBankAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBankError(null);
    setBankSuccess(null);
    setIsSavingBank(true);

    try {
      const res = await fetch("/api/bank-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountHolderName: holderName,
          bankName,
          accountNumber,
          ifscCode: ifscCode.toUpperCase(),
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setBankError(payload.error ?? "Unable to save bank account.");
        return;
      }

      setBankSuccess(
        `Saved ${payload.bankAccount.bankName} (${maskAccountNumber(payload.bankAccount.accountNumber)}).`
      );
      setSelectedBankId(payload.bankAccount.id);
      setHolderName("");
      setBankName("");
      setAccountNumber("");
      setIfscCode("");
      router.refresh();
    } catch {
      setBankError("Network error while saving bank account.");
    } finally {
      setIsSavingBank(false);
    }
  }

  async function handleSubmitWithdrawal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawSuccess(null);

    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount < 100) {
      setWithdrawError("Minimum withdrawal amount is ₹100.");
      return;
    }

    if (amount > balance.availableWithdrawableInr) {
      setWithdrawError(
        `Requested amount exceeds available unlocked balance (${formatInr(balance.availableWithdrawableInr)}).`
      );
      return;
    }

    setIsWithdrawing(true);
    try {
      const res = await fetch("/api/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankAccountId: selectedBankId,
          amount,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setWithdrawError(payload.error ?? "Unable to submit withdrawal request.");
        return;
      }

      setWithdrawSuccess(
        `Withdrawal request for ${formatInr(amount)} submitted. Pending admin approval and bank UTR settlement.`
      );
      setWithdrawAmount("");
      router.refresh();
    } catch {
      setWithdrawError("Network error while submitting withdrawal request.");
    } finally {
      setIsWithdrawing(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-2 mb-1 gap-1.5">
            <Link href="/dashboard">
              <ArrowLeft className="size-4" />
              Back to Portfolio
            </Link>
          </Button>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Bank Accounts & Withdrawals
            </h1>
            <Badge variant={isKycVerified ? "default" : "destructive"}>
              KYC {kycStatus}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage verified bank settlement accounts and withdraw unlocked matured funds in INR.
          </p>
        </div>
      </div>

      {!isKycVerified && (
        <Alert variant="destructive">
          <ShieldAlert className="size-4" />
          <AlertTitle>KYC Verification Required</AlertTitle>
          <AlertDescription>
            Withdrawals are disabled until an administrator approves your KYC status as VERIFIED.
          </AlertDescription>
        </Alert>
      )}

      {/* Balance KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Unlocked Withdrawable Balance
            </CardTitle>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold text-foreground tabular-nums">
              {formatInr(balance.availableWithdrawableInr)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Matured proceeds: {formatInr(balance.unlockedMaturedInr)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Committed / Prior Payouts
            </CardTitle>
            <Landmark className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tabular-nums">
              {formatInr(balance.committedWithdrawalsInr)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pending, approved & settled disbursements
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Locked Active Mandates
            </CardTitle>
            <Lock className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tabular-nums">
              {formatInr(balance.lockedActiveInr)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Unlocks automatically upon mandate maturity
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Forms: Submit Withdrawal + Save Bank Account */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Send className="size-4 text-primary" />
              Request Withdrawal
            </CardTitle>
            <CardDescription>
              Submit an NEFT/RTGS/IMPS payout request to one of your saved bank accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSubmitWithdrawal} className="space-y-4">
              {withdrawError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{withdrawError}</AlertDescription>
                </Alert>
              )}
              {withdrawSuccess && (
                <Alert className="border-border bg-muted/50 text-foreground">
                  <CheckCircle2 className="size-4" />
                  <AlertDescription>{withdrawSuccess}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="withdraw-bank">Destination Bank Account</Label>
                <Select
                  value={selectedBankId}
                  onValueChange={setSelectedBankId}
                  disabled={bankAccounts.length === 0}
                >
                  <SelectTrigger id="withdraw-bank" className="w-full">
                    <SelectValue placeholder="Add a bank account first" />
                  </SelectTrigger>
                  <SelectContent>
                    {bankAccounts.map((bank) => (
                      <SelectItem key={bank.id} value={bank.id}>
                        {bank.bankName} · {maskAccountNumber(bank.accountNumber)} ({bank.ifscCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="withdraw-amount">Amount (INR ₹)</Label>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() =>
                      setWithdrawAmount(String(Math.floor(balance.availableWithdrawableInr)))
                    }
                    disabled={balance.availableWithdrawableInr <= 0}
                    className="h-auto px-1.5 py-0.5 font-mono text-xs"
                  >
                    Max: {formatInr(balance.availableWithdrawableInr)}
                  </Button>
                </div>
                <Input
                  id="withdraw-amount"
                  type="number"
                  step="any"
                  min={100}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="Enter amount (min ₹100)"
                  className="font-mono tabular-nums"
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full gap-1.5"
                disabled={
                  isWithdrawing ||
                  !isKycVerified ||
                  bankAccounts.length === 0 ||
                  balance.availableWithdrawableInr < 100
                }
              >
                {isWithdrawing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Submitting Request...
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    Submit Withdrawal Request
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="border-b pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Building2 className="size-4 text-primary" />
              Add Bank Account
            </CardTitle>
            <CardDescription>
              Register an Indian bank account with IFSC code for withdrawal settlements.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <form onSubmit={handleSaveBankAccount} className="space-y-3">
              {bankError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" />
                  <AlertDescription>{bankError}</AlertDescription>
                </Alert>
              )}
              {bankSuccess && (
                <Alert className="border-border bg-muted/50 text-foreground">
                  <CheckCircle2 className="size-4" />
                  <AlertDescription>{bankSuccess}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bank-holder">Account Holder Name</Label>
                  <Input
                    id="bank-holder"
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="Alex Morgan"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bank-name">Bank Name</Label>
                  <Input
                    id="bank-name"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="HDFC Bank Ltd"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bank-acc">Account Number</Label>
                  <Input
                    id="bank-acc"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="50100482910428"
                    className="font-mono"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bank-ifsc">IFSC Code</Label>
                  <Input
                    id="bank-ifsc"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="HDFC0001234"
                    className="font-mono uppercase"
                    required
                  />
                </div>
              </div>

              <Button type="submit" variant="outline" className="w-full gap-1.5" disabled={isSavingBank}>
                {isSavingBank ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving Bank Details...
                  </>
                ) : (
                  <>
                    <Plus className="size-4" />
                    Save Bank Account
                  </>
                )}
              </Button>
            </form>

            {bankAccounts.length > 0 && (
              <div className="space-y-2 border-t pt-4">
                <p className="text-xs font-medium text-muted-foreground uppercase">
                  Saved Accounts ({bankAccounts.length})
                </p>
                <div className="space-y-2">
                  {bankAccounts.map((bank) => (
                    <div
                      key={bank.id}
                      className="flex items-center justify-between rounded-lg border bg-muted/25 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium">{bank.bankName}</p>
                        <p className="font-mono text-muted-foreground">
                          {maskAccountNumber(bank.accountNumber)} · {bank.ifscCode}
                        </p>
                      </div>
                      <Badge variant={bank.isVerified ? "default" : "secondary"}>
                        {bank.isVerified ? "Verified" : "Unverified"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Withdrawal Requests History */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base font-semibold">Withdrawal Requests</CardTitle>
          <CardDescription>
            Track approval status and bank UTR disbursement references.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {withdrawalRequests.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No withdrawal requests submitted yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requested Date</TableHead>
                  <TableHead>Bank Account</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">UTR Number</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawalRequests.map((wdr) => (
                  <TableRow key={wdr.id}>
                    <TableCell className="tabular-nums">{formatDate(wdr.createdAt)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{wdr.bankAccount.bankName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {maskAccountNumber(wdr.bankAccount.accountNumber)} ·{" "}
                        {wdr.bankAccount.ifscCode}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      {formatInr(wdr.amount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={WITHDRAWAL_BADGE[wdr.status]}>{wdr.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {wdr.utrNumber ?? "Pending Settlement"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
