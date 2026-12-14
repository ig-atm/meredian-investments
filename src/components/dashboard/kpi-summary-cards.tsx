"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Landmark,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type DisplayCurrency,
  USD_TO_INR_RATE,
  formatConvertedCurrency,
  formatPercent,
} from "@/lib/format";
import type { NextPayoutInfo } from "@/lib/portfolio-analytics";

interface KpiSummaryCardsProps {
  totalPrincipalUsd: number;
  totalCurrentValueUsd: number;
  activeCount: number;
  maturedCount: number;
  nextPayout: NextPayoutInfo;
  displayCurrency: DisplayCurrency;
}

export function KpiSummaryCards({
  totalPrincipalUsd,
  totalCurrentValueUsd,
  activeCount,
  maturedCount,
  nextPayout,
  displayCurrency,
}: KpiSummaryCardsProps) {
  const netReturnUsd = totalCurrentValueUsd - totalPrincipalUsd;
  const netReturnPct =
    totalPrincipalUsd > 0 ? (netReturnUsd / totalPrincipalUsd) * 100 : 0;
  const isPositive = netReturnUsd >= 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Total Principal Invested
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Landmark className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
            {formatConvertedCurrency(totalPrincipalUsd, "USD", displayCurrency)}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {displayCurrency === "INR"
              ? `USD Eq: ${formatConvertedCurrency(totalPrincipalUsd, "USD", "USD")} · 1 USD = ₹${USD_TO_INR_RATE}`
              : `INR Eq: ${formatConvertedCurrency(totalPrincipalUsd, "USD", "INR")}`}
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Current Portfolio Valuation
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Wallet className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
            {formatConvertedCurrency(totalCurrentValueUsd, "USD", displayCurrency)}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {activeCount} active · {maturedCount} matured{" "}
            {activeCount + maturedCount === 1 ? "mandate" : "mandates"}
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Total Net Returns
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <TrendingUp className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {isPositive ? "+" : ""}
              {formatConvertedCurrency(netReturnUsd, "USD", displayCurrency)}
            </span>
            <Badge
              variant="outline"
              className="gap-0.5 font-mono tabular-nums"
            >
              {isPositive ? (
                <ArrowUpRight className="size-3" />
              ) : (
                <ArrowDownRight className="size-3" />
              )}
              {formatPercent(netReturnPct)}
            </Badge>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Cumulative mark-to-market yield
          </p>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Next Scheduled Payout
          </CardTitle>
          <span className="flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <CalendarClock className="size-4" />
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tracking-tight tabular-nums">
            {nextPayout.headline}
          </div>
          <p className="mt-1.5 truncate text-xs text-muted-foreground" title={nextPayout.sublabel}>
            {nextPayout.sublabel}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
