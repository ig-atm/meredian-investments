"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, TrendingUp } from "lucide-react";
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
import { formatCurrency } from "@/lib/format";
import type { AdminPlanRecord, AdminPositionRecord } from "@/types/admin";

type ScopeMode = "PLAN" | "POSITION";
type UpdateType = "YIELD_PERCENT" | "NAV_VALUE";

interface PortfolioReturnUpdaterProps {
  plans: AdminPlanRecord[];
  positions: AdminPositionRecord[];
}

export function PortfolioReturnUpdater({
  plans,
  positions,
}: PortfolioReturnUpdaterProps) {
  const router = useRouter();
  const activePositions = React.useMemo(
    () => positions.filter((p) => p.status === "ACTIVE"),
    [positions]
  );

  const [scope, setScope] = React.useState<ScopeMode>("PLAN");
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>(plans[0]?.id ?? "");
  const [selectedPositionId, setSelectedPositionId] = React.useState<string>(
    activePositions[0]?.id ?? ""
  );
  const [updateType, setUpdateType] = React.useState<UpdateType>("YIELD_PERCENT");
  const [valueInput, setValueInput] = React.useState<string>("2.5");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const targetId = scope === "PLAN" ? selectedPlanId : selectedPositionId;

  const targetPositions = React.useMemo(() => {
    if (scope === "PLAN") {
      return activePositions.filter((p) => p.planId === selectedPlanId);
    }
    return activePositions.filter((p) => p.id === selectedPositionId);
  }, [scope, selectedPlanId, selectedPositionId, activePositions]);

  // Adjust sensible default when switching update mode
  function handleUpdateTypeChange(nextType: UpdateType) {
    setUpdateType(nextType);
    setError(null);
    setSuccessMessage(null);
    if (nextType === "YIELD_PERCENT") {
      setValueInput("2.5");
    } else if (scope === "POSITION") {
      const pos = activePositions.find((p) => p.id === selectedPositionId);
      setValueInput(pos ? String(Number((pos.currentValue * 1.03).toFixed(2))) : "");
    } else {
      setValueInput("1.03");
    }
  }

  function handleScopeChange(nextScope: ScopeMode) {
    setScope(nextScope);
    setError(null);
    setSuccessMessage(null);
    if (updateType === "NAV_VALUE") {
      if (nextScope === "POSITION") {
        const pos = activePositions.find((p) => p.id === selectedPositionId);
        setValueInput(pos ? String(Number((pos.currentValue * 1.03).toFixed(2))) : "");
      } else {
        setValueInput("1.03");
      }
    }
  }

  const numericValue = Number(valueInput);
  const isValidNumber = Number.isFinite(numericValue) && numericValue > 0;

  const previewRows = React.useMemo(() => {
    return targetPositions.map((pos) => {
      if (!isValidNumber) {
        return {
          ...pos,
          creditAmount: 0,
          projectedNewValue: pos.currentValue,
          valid: false,
        };
      }

      let rawNewValue: number;
      if (updateType === "YIELD_PERCENT") {
        rawNewValue = pos.currentValue * (1 + numericValue / 100);
      } else if (scope === "POSITION") {
        rawNewValue = numericValue;
      } else {
        rawNewValue = pos.currentValue * numericValue;
      }

      const projectedNewValue = Number(rawNewValue.toFixed(2));
      const creditAmount = Number((projectedNewValue - pos.currentValue).toFixed(2));
      return {
        ...pos,
        creditAmount,
        projectedNewValue,
        valid: creditAmount > 0,
      };
    });
  }, [targetPositions, isValidNumber, updateType, numericValue, scope]);

  const totalCreditUsd = previewRows.reduce(
    (sum, r) => sum + (r.valid ? r.creditAmount : 0),
    0
  );
  const canSubmit =
    !isSubmitting &&
    previewRows.length > 0 &&
    previewRows.every((r) => r.valid);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/admin/returns/credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          targetId,
          updateType,
          value: numericValue,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Failed to apply portfolio return update.");
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage(
        `Credited ${formatCurrency(payload.totalCreditedUsd)} across ${payload.updatedCount} active ${payload.updatedCount === 1 ? "position" : "positions"} and recorded completed RETURN transactions.`
      );
      router.refresh();
    } catch {
      setError("Network error while batch-crediting returns.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="border-b pb-5">
          <CardTitle className="text-base font-semibold">
            Portfolio & Return Updater
          </CardTitle>
          <CardDescription>
            Apply yield distributions or NAV revaluations to an entire plan or individual position.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {successMessage && (
              <Alert className="border-border bg-muted/50 text-foreground">
                <CheckCircle2 className="size-4" />
                <AlertTitle>Returns Credited</AlertTitle>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label>Target Scope</Label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border bg-muted/40 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={scope === "PLAN" ? "default" : "ghost"}
                  onClick={() => handleScopeChange("PLAN")}
                >
                  By Investment Plan
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={scope === "POSITION" ? "default" : "ghost"}
                  onClick={() => handleScopeChange("POSITION")}
                >
                  Single Position
                </Button>
              </div>
            </div>

            {scope === "PLAN" ? (
              <div className="space-y-2">
                <Label htmlFor="admin-plan-target">Investment Plan (Batch)</Label>
                <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                  <SelectTrigger id="admin-plan-target" className="w-full">
                    <SelectValue placeholder="Select investment plan" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name} · {plan.activePositionsCount} active (
                        {formatCurrency(plan.activeAumUsd)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="admin-position-target">Client Portfolio Position</Label>
                <Select
                  value={selectedPositionId}
                  onValueChange={(id) => {
                    setSelectedPositionId(id);
                    if (updateType === "NAV_VALUE") {
                      const pos = activePositions.find((p) => p.id === id);
                      if (pos) {
                        setValueInput(String(Number((pos.currentValue * 1.03).toFixed(2))));
                      }
                    }
                  }}
                >
                  <SelectTrigger id="admin-position-target" className="w-full">
                    <SelectValue placeholder="Select active client position" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {activePositions.map((pos) => (
                      <SelectItem key={pos.id} value={pos.id}>
                        {pos.clientName} — {pos.planName} ({formatCurrency(pos.currentValue)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Calculation Method</Label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border bg-muted/40 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={updateType === "YIELD_PERCENT" ? "default" : "ghost"}
                  onClick={() => handleUpdateTypeChange("YIELD_PERCENT")}
                >
                  Yield / Return (%)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={updateType === "NAV_VALUE" ? "default" : "ghost"}
                  onClick={() => handleUpdateTypeChange("NAV_VALUE")}
                >
                  {scope === "POSITION" ? "Exact NAV ($)" : "NAV Multiplier (×)"}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="return-value-input">
                {updateType === "YIELD_PERCENT"
                  ? "Yield / Return Percentage (%)"
                  : scope === "POSITION"
                    ? "Updated Position NAV (USD)"
                    : "Batch NAV Multiplier (e.g., 1.04 = +4.0%)"}
              </Label>
              <Input
                id="return-value-input"
                type="number"
                step="any"
                min={0}
                value={valueInput}
                onChange={(e) => {
                  setValueInput(e.target.value);
                  setError(null);
                  setSuccessMessage(null);
                }}
                className="font-mono tabular-nums"
                required
              />

              {updateType === "YIELD_PERCENT" && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["1.5", "2.5", "4.0", "6.5"].map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setValueInput(preset)}
                      className="font-mono text-xs"
                    >
                      +{preset}%
                    </Button>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full gap-1.5" disabled={!canSubmit}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Batch-Crediting Returns...
                </>
              ) : (
                <>
                  <TrendingUp className="size-4" />
                  Batch-Credit RETURN Transactions ({previewRows.length})
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/70 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b pb-5">
          <div>
            <CardTitle className="text-base font-semibold">
              Batch Valuation Impact Preview
            </CardTitle>
            <CardDescription>
              Simulated `currentValue` adjustments and `RETURN` ledger entries before execution.
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono tabular-nums">
            Total Credit: +{formatCurrency(totalCreditUsd)}
          </Badge>
        </CardHeader>

        <CardContent className="pt-4">
          {previewRows.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No active positions found for the selected scope.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Current Value</TableHead>
                  <TableHead className="text-right">RETURN Credit</TableHead>
                  <TableHead className="text-right">New Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="font-medium">{row.clientName}</div>
                      <div className="text-xs text-muted-foreground">{row.clientEmail}</div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {row.planName}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatCurrency(row.currentValue)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {row.valid ? (
                        <span className="font-medium text-foreground">
                          +{formatCurrency(row.creditAmount)}
                        </span>
                      ) : (
                        <span className="text-destructive">Invalid delta</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(row.projectedNewValue)}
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
