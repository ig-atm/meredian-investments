"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  type DisplayCurrency,
  addMonths,
  formatConvertedCurrency,
  formatDate,
  formatPercent,
} from "@/lib/format";
import type { SerializedPosition } from "@/lib/portfolio-analytics";

type PositionFilter = "ALL" | "ACTIVE" | "CLOSED";

interface ActiveInvestmentsTableProps {
  positions: SerializedPosition[];
  displayCurrency: DisplayCurrency;
}

export function ActiveInvestmentsTable({
  positions,
  displayCurrency,
}: ActiveInvestmentsTableProps) {
  const [statusFilter, setStatusFilter] = React.useState<PositionFilter>("ALL");

  const activeCount = positions.filter((p) => p.status === "ACTIVE").length;
  const closedCount = positions.filter((p) => p.status === "CLOSED").length;

  const filtered = React.useMemo(() => {
    const base =
      statusFilter === "ALL"
        ? positions
        : positions.filter((p) => p.status === statusFilter);

    return [...base].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "ACTIVE" ? -1 : 1;
      }
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
    });
  }, [positions, statusFilter]);

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">Active Investments</CardTitle>
          <CardDescription>
            Capital allocations, live mark-to-market valuation, and lock-in maturity dates.
          </CardDescription>
        </div>

        <div className="inline-flex w-fit items-center rounded-lg border bg-muted/40 p-0.5">
          {(
            [
              { key: "ALL", label: `All (${positions.length})` },
              { key: "ACTIVE", label: `Active (${activeCount})` },
              { key: "CLOSED", label: `Closed (${closedCount})` },
            ] as const
          ).map((item) => (
            <Button
              key={item.key}
              type="button"
              size="xs"
              variant={statusFilter === item.key ? "default" : "ghost"}
              onClick={() => setStatusFilter(item.key)}
              className="text-xs tabular-nums"
            >
              {item.label}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="pt-4">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No investment positions match the selected filter.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Plan Name</TableHead>
                <TableHead className="text-right">Principal Invested</TableHead>
                <TableHead className="text-right">Current Value</TableHead>
                <TableHead className="text-right">ROI %</TableHead>
                <TableHead>Lock-in End Date</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((pos) => {
                const gainUsd = pos.currentValue - pos.principalAmount;
                const roiPct =
                  pos.principalAmount > 0 ? (gainUsd / pos.principalAmount) * 100 : 0;
                const lockInEnd = addMonths(pos.startDate, pos.plan.lockInMonths);
                const isPositive = roiPct > 0;

                return (
                  <TableRow key={pos.id}>
                    <TableCell>
                      <div className="font-medium">{pos.plan.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{pos.plan.riskLevel} risk</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          Target {pos.plan.expectedRoiPercent.toFixed(1)}% p.a.
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatConvertedCurrency(pos.principalAmount, "USD", displayCurrency)}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium tabular-nums">
                      {formatConvertedCurrency(pos.currentValue, "USD", displayCurrency)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      <span
                        className={
                          isPositive
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {formatPercent(roiPct)}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <div className="font-medium">{formatDate(lockInEnd)}</div>
                      <div className="text-xs text-muted-foreground">
                        {pos.plan.lockInMonths} mo from {formatDate(pos.startDate)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={pos.status === "ACTIVE" ? "default" : "secondary"}
                      >
                        {pos.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
