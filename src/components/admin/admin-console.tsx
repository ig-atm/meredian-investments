"use client";

import * as React from "react";
import {
  Clock,
  Landmark,
  Layers,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AuditLogPanel } from "@/components/admin/audit-log-panel";
import { GlobalLedgerPayoutLog } from "@/components/admin/global-ledger-payout-log";
import { KycVerificationQueue } from "@/components/admin/kyc-verification-queue";
import { PortfolioReturnUpdater } from "@/components/admin/portfolio-return-updater";
import { WithdrawalRequestsPanel } from "@/components/admin/withdrawal-requests-panel";
import { formatCurrency } from "@/lib/format";
import type {
  AdminAuditLogRecord,
  AdminClientRecord,
  AdminPlanRecord,
  AdminPositionRecord,
  AdminTransactionRecord,
  AdminWithdrawalRecord,
} from "@/types/admin";

interface AdminConsoleProps {
  users: AdminClientRecord[];
  plans: AdminPlanRecord[];
  positions: AdminPositionRecord[];
  transactions: AdminTransactionRecord[];
  withdrawals: AdminWithdrawalRecord[];
  auditLogs: AdminAuditLogRecord[];
}

export function AdminConsole({
  users,
  plans,
  positions,
  transactions,
  withdrawals,
  auditLogs,
}: AdminConsoleProps) {
  const pendingWithdrawalRequestsCount = withdrawals.filter(
    (w) => w.status === "PENDING" || w.status === "APPROVED"
  ).length;
  const clientUsers = users.filter((u) => u.role === "CLIENT");
  const pendingKycCount = clientUsers.filter((u) => u.kycStatus === "PENDING").length;

  const totalAumUsd = positions.reduce((sum, p) => sum + p.currentValue, 0);
  const activePositionsCount = positions.filter((p) => p.status === "ACTIVE").length;

  const settledDepositsUsd = transactions
    .filter((tx) => tx.type === "DEPOSIT" && tx.status === "COMPLETED")
    .reduce((sum, tx) => sum + (tx.baseAmountUsd ?? tx.amount), 0);

  const pendingWithdrawals = transactions.filter(
    (tx) => tx.type === "WITHDRAWAL" && tx.status === "PENDING"
  );
  const pendingWithdrawalsUsd = pendingWithdrawals.reduce(
    (sum, tx) => sum + (tx.baseAmountUsd ?? tx.amount),
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Administrator{" "}
            <span className="font-serif font-medium italic">Console</span>
          </h1>
          <Badge>ADMIN ONLY</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Compliance KYC verification queue, portfolio yield & NAV updater, and global payout ledger.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Total Platform AUM
            </CardTitle>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(totalAumUsd)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {activePositionsCount} active across {positions.length} mandates
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Settled Deposits
            </CardTitle>
            <Landmark className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(settledDepositsUsd)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Across {clientUsers.length} registered client accounts
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Pending KYC Queue
            </CardTitle>
            <ShieldCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {pendingKycCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {pendingKycCount === 1
                ? "Client awaiting compliance sign-off"
                : "Clients awaiting compliance sign-off"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Pending Withdrawals
            </CardTitle>
            <Clock className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(pendingWithdrawalsUsd)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {pendingWithdrawals.length} pending payout{" "}
              {pendingWithdrawals.length === 1 ? "request" : "requests"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="kyc" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="kyc" className="gap-1.5">
            Client & KYC Queue
            {pendingKycCount > 0 && (
              <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                {pendingKycCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="returns">Portfolio & Return Updater</TabsTrigger>
          <TabsTrigger value="withdrawals" className="gap-1.5">
            Withdrawal Approvals
            {pendingWithdrawalRequestsCount > 0 && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {pendingWithdrawalRequestsCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="ledger" className="gap-1.5">
            Global Ledger & Payouts
            {pendingWithdrawals.length > 0 && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {pendingWithdrawals.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit">Audit Log ({auditLogs.length})</TabsTrigger>
          <TabsTrigger value="plans">Plans ({plans.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="kyc">
          <KycVerificationQueue users={users} />
        </TabsContent>

        <TabsContent value="returns">
          <PortfolioReturnUpdater plans={plans} positions={positions} />
        </TabsContent>

        <TabsContent value="withdrawals">
          <WithdrawalRequestsPanel withdrawals={withdrawals} />
        </TabsContent>

        <TabsContent value="ledger">
          <GlobalLedgerPayoutLog
            transactions={transactions}
            totalAumUsd={totalAumUsd}
            settledDepositsUsd={settledDepositsUsd}
          />
        </TabsContent>

        <TabsContent value="audit">
          <AuditLogPanel logs={auditLogs} />
        </TabsContent>

        <TabsContent value="plans">
          <Card className="border-border/70 shadow-xs">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Layers className="size-4 text-muted-foreground" />
                <CardTitle className="text-base font-semibold">
                  Managed Investment Plans
                </CardTitle>
              </div>
              <CardDescription>
                Configured yield targets, lock-in durations, and active AUM per strategy.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan Name</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead className="text-right">Target ROI</TableHead>
                    <TableHead className="text-right">Lock-In</TableHead>
                    <TableHead className="text-right">Min Amount</TableHead>
                    <TableHead className="text-right">Active Mandates</TableHead>
                    <TableHead className="text-right">Active AUM</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell className="font-medium">{plan.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{plan.riskLevel}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {plan.expectedRoiPercent.toFixed(1)}%
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {plan.lockInMonths} mo
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatCurrency(plan.minAmount)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {plan.activePositionsCount}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium tabular-nums">
                        {formatCurrency(plan.activeAumUsd)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
