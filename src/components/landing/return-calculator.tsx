"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Info, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
  type DisplayCurrency,
  USD_TO_INR_RATE,
  formatCurrency,
} from "@/lib/format";
import type { SerializedPlan } from "@/lib/portfolio-analytics";

const ANNUAL_MANAGEMENT_FEE_PERCENT = 0.75;
const HORIZON_OPTIONS = [3, 6, 12, 24, 36] as const;

interface ReturnCalculatorProps {
  plans: SerializedPlan[];
  isAuthenticated: boolean;
  portalHref: string;
}

export function ReturnCalculator({
  plans,
  isAuthenticated,
  portalHref,
}: ReturnCalculatorProps) {
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>(
    plans[1]?.id ?? plans[0]?.id ?? ""
  );
  const [currency, setCurrency] = React.useState<DisplayCurrency>("INR");
  const [amountInput, setAmountInput] = React.useState<string>("1500000");
  const [horizonMonths, setHorizonMonths] = React.useState<number>(
    plans[1]?.lockInMonths ?? 12
  );

  const selectedPlan = React.useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0],
    [plans, selectedPlanId]
  );

  function handlePlanChange(planId: string) {
    setSelectedPlanId(planId);
    const nextPlan = plans.find((p) => p.id === planId);
    if (nextPlan) {
      setHorizonMonths(nextPlan.lockInMonths);
      const minInCurrency =
        currency === "USD"
          ? Math.round(nextPlan.minAmount / USD_TO_INR_RATE)
          : nextPlan.minAmount;
      if (!Number.isFinite(Number(amountInput)) || Number(amountInput) < minInCurrency) {
        setAmountInput(String(minInCurrency));
      }
    }
  }

  function handleCurrencySwitch(nextCurrency: DisplayCurrency) {
    if (nextCurrency === currency) return;
    const current = Number(amountInput);
    if (Number.isFinite(current) && current > 0) {
      const converted =
        nextCurrency === "INR"
          ? Math.round(current * USD_TO_INR_RATE)
          : Math.round(current / USD_TO_INR_RATE);
      setAmountInput(String(converted));
    }
    setCurrency(nextCurrency);
  }

  const principal = Math.max(0, Number(amountInput) || 0);
  const minInCurrency = selectedPlan
    ? currency === "USD"
      ? Math.round(selectedPlan.minAmount / USD_TO_INR_RATE)
      : selectedPlan.minAmount
    : 0;

  const years = horizonMonths / 12;
  const grossAnnualRoi = selectedPlan?.expectedRoiPercent ?? 12;
  const netAnnualRoi = Math.max(0, grossAnnualRoi - ANNUAL_MANAGEMENT_FEE_PERCENT);

  const grossGain =
    principal * (Math.pow(1 + grossAnnualRoi / 100, years) - 1);
  const netGain =
    principal * (Math.pow(1 + netAnnualRoi / 100, years) - 1);
  const feeAmount = Math.max(0, grossGain - netGain);
  const netMaturityValue = principal + netGain;

  const presets =
    currency === "INR"
      ? [
          { label: "₹5L", value: 500000 },
          { label: "₹15L", value: 1500000 },
          { label: "₹50L", value: 5000000 },
        ]
      : [
          { label: "$10K", value: 10000 },
          { label: "$25K", value: 25000 },
          { label: "$100K", value: 100000 },
        ];

  return (
    <Card className="border-border/80 shadow-sm">
      <CardHeader className="border-b pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Calculator className="size-3.5" />
            </span>
            <CardTitle className="text-base font-semibold">
              Transparent Fee & Return Calculator
            </CardTitle>
          </div>
          <div className="inline-flex items-center rounded-md border bg-muted/40 p-0.5">
            {(["INR", "USD"] as const).map((curr) => (
              <Button
                key={curr}
                type="button"
                size="xs"
                variant={currency === curr ? "default" : "ghost"}
                onClick={() => handleCurrencySwitch(curr)}
                className="font-mono text-[11px]"
              >
                {curr}
              </Button>
            ))}
          </div>
        </div>
        <CardDescription>
          Preview net returns after our flat {ANNUAL_MANAGEMENT_FEE_PERCENT}% annual management fee.
          Zero entry or exit loads.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {selectedPlan && (
          <div className="space-y-2">
            <Label htmlFor="calc-plan">Investment Strategy</Label>
            <Select value={selectedPlan.id} onValueChange={handlePlanChange}>
              <SelectTrigger id="calc-plan" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name} · {plan.expectedRoiPercent.toFixed(1)}% Gross ROI
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="calc-amount">Allocation ({currency})</Label>
              {selectedPlan && (
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  Min {formatCurrency(minInCurrency, currency, { compact: true })}
                </span>
              )}
            </div>
            <Input
              id="calc-amount"
              type="number"
              min={0}
              step="any"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="font-mono tabular-nums"
            />
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <Button
                  key={p.label}
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setAmountInput(String(p.value))}
                  className="font-mono text-[11px]"
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Holding Horizon</Label>
            <div className="grid grid-cols-5 gap-1 rounded-lg border bg-muted/35 p-1">
              {HORIZON_OPTIONS.map((months) => (
                <Button
                  key={months}
                  type="button"
                  size="xs"
                  variant={horizonMonths === months ? "default" : "ghost"}
                  onClick={() => setHorizonMonths(months)}
                  className="font-mono text-[11px] tabular-nums"
                >
                  {months}m
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Plan lock-in: {selectedPlan?.lockInMonths ?? 12} months
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border bg-muted/35 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Gross Projected Yield ({grossAnnualRoi.toFixed(1)}% p.a.)
            </span>
            <span className="font-mono font-medium tabular-nums">
              +{formatCurrency(grossGain, currency)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Management Fee ({ANNUAL_MANAGEMENT_FEE_PERCENT}% p.a. · 0% entry/exit)
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              -{formatCurrency(feeAmount, currency)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t pt-2.5">
            <div>
              <span className="text-xs font-medium text-muted-foreground">
                Net Estimated Return
              </span>
              <Badge
                variant="outline"
                className="ml-2 font-mono text-[11px] tabular-nums"
              >
                <TrendingUp className="mr-1 size-3" />
                {netAnnualRoi.toFixed(2)}% net p.a.
              </Badge>
            </div>
            <span className="font-mono text-base font-semibold text-foreground tabular-nums">
              +{formatCurrency(netGain, currency)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t pt-2.5">
            <span className="text-sm font-medium">Projected Maturity Value</span>
            <span className="font-mono text-lg font-semibold tabular-nums">
              {formatCurrency(netMaturityValue, currency)}
            </span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex-col items-stretch gap-3 border-t pt-4">
        <Button asChild className="w-full gap-1.5">
          <Link href={isAuthenticated ? portalHref : "/register"}>
            {isAuthenticated ? "Invest from Client Portal" : "Open Account & Start KYC"}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
        <p className="flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Illustrative calculation only. Target yields are not guaranteed; bank/gateway processing
          taxes apply per statutory rules.
        </p>
      </CardFooter>
    </Card>
  );
}
