"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Landmark, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActiveInvestmentsTable } from "@/components/dashboard/active-investments-table";
import { KpiSummaryCards } from "@/components/dashboard/kpi-summary-cards";
import { NewInvestmentModal } from "@/components/dashboard/new-investment-modal";
import { PortfolioPerformanceChart } from "@/components/dashboard/portfolio-performance-chart";
import { TransactionsLedgerCard } from "@/components/dashboard/transactions-ledger-card";
import { type DisplayCurrency, formatDate } from "@/lib/format";
import {
  computeNextScheduledPayout,
  type SerializedPlan,
  type SerializedPosition,
  type SerializedTransaction,
} from "@/lib/portfolio-analytics";
import type { KycStatus, UserRole } from "@/types/domain";

interface ClientDashboardProps {
  user: {
    id: string;
    name: string | null;
    email: string;
    role: UserRole;
    kycStatus: KycStatus;
    createdAt: string;
  };
  positions: SerializedPosition[];
  transactions: SerializedTransaction[];
  plans: SerializedPlan[];
  initialPlanId?: string;
  initialAmountInr?: number;
  demoPaymentMode?: boolean;
}

export function ClientDashboard({
  user,
  positions,
  transactions,
  plans,
  initialPlanId,
  initialAmountInr,
  demoPaymentMode = false,
}: ClientDashboardProps) {
  const [displayCurrency, setDisplayCurrency] = React.useState<DisplayCurrency>("USD");
  const [depositSuccessMessage, setDepositSuccessMessage] = React.useState<string | null>(
    null
  );

  const totalPrincipalUsd = React.useMemo(
    () => positions.reduce((sum, p) => sum + p.principalAmount, 0),
    [positions]
  );
  const totalCurrentValueUsd = React.useMemo(
    () => positions.reduce((sum, p) => sum + p.currentValue, 0),
    [positions]
  );
  const activeCount = React.useMemo(
    () => positions.filter((p) => p.status === "ACTIVE").length,
    [positions]
  );
  const maturedCount = positions.length - activeCount;

  const nextPayout = React.useMemo(
    () => computeNextScheduledPayout(positions, transactions),
    [positions, transactions]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Client{" "}
              <span className="font-serif font-medium italic">Portfolio</span>
            </h1>
            <Badge
              variant={user.kycStatus === "VERIFIED" ? "default" : "secondary"}
            >
              KYC {user.kycStatus}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {user.name ?? user.email} · Client since {formatDate(user.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center rounded-lg border bg-muted/40 p-0.5"
            role="group"
            aria-label="Display currency"
          >
            {(["USD", "INR"] as const).map((curr) => (
              <Button
                key={curr}
                type="button"
                size="xs"
                variant={displayCurrency === curr ? "default" : "ghost"}
                onClick={() => setDisplayCurrency(curr)}
                className="font-mono text-xs"
              >
                {curr === "USD" ? "USD ($)" : "INR (₹)"}
              </Button>
            ))}
          </div>

          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/withdraw" className="gap-1.5">
              <Landmark className="size-3.5" />
              Withdraw Funds
            </Link>
          </Button>

          {user.role === "ADMIN" && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin" className="gap-1.5">
                Admin Console
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          )}

          <NewInvestmentModal
            plans={plans}
            displayCurrency={displayCurrency}
            kycStatus={user.kycStatus}
            initialPlanId={initialPlanId}
            initialAmountInr={initialAmountInr}
            demoMode={demoPaymentMode}
            onSuccess={(msg) => setDepositSuccessMessage(msg)}
          />
        </div>
      </div>

      {user.kycStatus === "PENDING" && (
        <Alert>
          <ShieldAlert className="size-4" />
          <AlertTitle>KYC Verification Pending</AlertTitle>
          <AlertDescription>
            Your identity verification is under compliance review. Outgoing withdrawals remain
            paused until an administrator verifies your account.
          </AlertDescription>
        </Alert>
      )}

      {depositSuccessMessage && (
        <Alert className="border-border bg-muted/50 text-foreground">
          <CheckCircle2 className="size-4" />
          <AlertTitle>Investment Confirmed</AlertTitle>
          <AlertDescription>{depositSuccessMessage}</AlertDescription>
        </Alert>
      )}

      <KpiSummaryCards
        totalPrincipalUsd={totalPrincipalUsd}
        totalCurrentValueUsd={totalCurrentValueUsd}
        activeCount={activeCount}
        maturedCount={maturedCount}
        nextPayout={nextPayout}
        displayCurrency={displayCurrency}
      />

      <PortfolioPerformanceChart
        positions={positions}
        displayCurrency={displayCurrency}
      />

      <ActiveInvestmentsTable
        positions={positions}
        displayCurrency={displayCurrency}
      />

      <TransactionsLedgerCard
        transactions={transactions}
        displayCurrency={displayCurrency}
        clientName={user.name ?? user.email}
        clientEmail={user.email}
        kycStatus={user.kycStatus}
        totalPrincipalUsd={totalPrincipalUsd}
        totalCurrentValueUsd={totalCurrentValueUsd}
      />
    </div>
  );
}
