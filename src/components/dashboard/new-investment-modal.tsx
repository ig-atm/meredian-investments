"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  addMonths,
  formatCurrency,
  formatDate,
  formatInr,
} from "@/lib/format";
import {
  matchPlanForInrAmount,
  type SerializedPlan,
} from "@/lib/portfolio-analytics";
import type { KycStatus } from "@/types/domain";

interface NewInvestmentModalProps {
  plans: SerializedPlan[];
  displayCurrency: DisplayCurrency;
  kycStatus: KycStatus;
  initialPlanId?: string;
  initialAmountInr?: number;
  demoMode?: boolean;
  onSuccess?: (message: string) => void;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function NewInvestmentModal({
  plans,
  displayCurrency,
  kycStatus,
  initialPlanId,
  initialAmountInr,
  demoMode = false,
  onSuccess,
}: NewInvestmentModalProps) {
  const router = useRouter();
  const sortedPlans = React.useMemo(
    () => [...plans].sort((a, b) => a.tierLevel - b.tierLevel),
    [plans]
  );

  const preselectedPlan = React.useMemo(
    () =>
      initialPlanId
        ? sortedPlans.find((p) => p.id === initialPlanId)
        : undefined,
    [sortedPlans, initialPlanId]
  );

  const [open, setOpen] = React.useState(() => Boolean(preselectedPlan));
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>(
    () => preselectedPlan?.id ?? sortedPlans[0]?.id ?? ""
  );
  const [currency, setCurrency] = React.useState<DisplayCurrency>("INR");
  const [amountInput, setAmountInput] = React.useState<string>(() => {
    if (preselectedPlan) {
      return String(initialAmountInr ?? preselectedPlan.minAmount);
    }
    return String(sortedPlans[0]?.minAmount ?? 100);
  });
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedPlan = React.useMemo(
    () => sortedPlans.find((p) => p.id === selectedPlanId) ?? sortedPlans[0],
    [sortedPlans, selectedPlanId]
  );

  const initializedFromQueryRef = React.useRef(Boolean(preselectedPlan));

  React.useEffect(() => {
    if (open && selectedPlan) {
      setError(null);
      setStatusMessage(null);
      if (initializedFromQueryRef.current) {
        initializedFromQueryRef.current = false;
        return;
      }
      setCurrency("INR");
      setAmountInput(String(selectedPlan.minAmount));
    }
  }, [open, selectedPlan]);

  const parsedAmount = Number(amountInput);
  const isAmountNumeric = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const amountInInr = isAmountNumeric
    ? currency === "USD"
      ? parsedAmount * USD_TO_INR_RATE
      : parsedAmount
    : 0;

  const autoMatchedPlan = React.useMemo(
    () => matchPlanForInrAmount(sortedPlans, amountInInr),
    [sortedPlans, amountInInr]
  );

  const meetsMin = selectedPlan
    ? amountInInr + 0.01 >= selectedPlan.minAmount
    : false;
  const meetsMax = selectedPlan
    ? selectedPlan.maxAmount === null || amountInInr - 0.01 <= selectedPlan.maxAmount
    : false;
  const withinTierRange = meetsMin && meetsMax;
  const isKycVerified = kycStatus === "VERIFIED";

  const projectedGain = React.useMemo(() => {
    if (!selectedPlan || !isAmountNumeric) return 0;
    if (selectedPlan.lockInMonths <= 0) {
      return parsedAmount * (selectedPlan.expectedRoiPercent / 100);
    }
    const years = selectedPlan.lockInMonths / 12;
    return parsedAmount * (Math.pow(1 + selectedPlan.expectedRoiPercent / 100, years) - 1);
  }, [selectedPlan, isAmountNumeric, parsedAmount]);

  const projectedMaturityValue = isAmountNumeric ? parsedAmount + projectedGain : 0;
  const maturityDate = selectedPlan
    ? addMonths(new Date(), selectedPlan.lockInMonths)
    : new Date();

  function handlePlanChange(planId: string) {
    setSelectedPlanId(planId);
    setError(null);
    const nextPlan = sortedPlans.find((p) => p.id === planId);
    if (nextPlan) {
      const nextDefault =
        currency === "USD"
          ? Number((nextPlan.minAmount / USD_TO_INR_RATE).toFixed(2))
          : nextPlan.minAmount;
      setAmountInput(String(nextDefault));
    }
  }

  function handleCurrencyChange(nextCurrency: DisplayCurrency) {
    if (nextCurrency === currency) return;
    if (isAmountNumeric) {
      const converted =
        nextCurrency === "INR"
          ? Math.round(parsedAmount * USD_TO_INR_RATE)
          : Number((parsedAmount / USD_TO_INR_RATE).toFixed(2));
      setAmountInput(String(converted));
    }
    setCurrency(nextCurrency);
    setError(null);
  }

  async function pollOrderSettlement(orderId: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      await new Promise((r) => setTimeout(r, 1200));
      const res = await fetch(`/api/payments/status?orderId=${encodeURIComponent(orderId)}`);
      if (!res.ok) continue;
      const data = await res.json();
      if (data.transaction?.status === "COMPLETED") {
        return "COMPLETED" as const;
      }
      if (data.transaction?.status === "FAILED") {
        return "FAILED" as const;
      }
    }
    return "PENDING" as const;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedPlan) return;

    if (!isKycVerified) {
      setError("KYC verification is required before initiating a payment order.");
      return;
    }

    if (!isAmountNumeric) {
      setError("Please enter a valid positive investment amount.");
      return;
    }

    if (!meetsMin) {
      setError(
        `Minimum investment for Tier ${selectedPlan.tierLevel} (${selectedPlan.name}) is ${formatInr(selectedPlan.minAmount)}.`
      );
      return;
    }

    if (!meetsMax && selectedPlan.maxAmount !== null) {
      setError(
        `Maximum investment for Tier ${selectedPlan.tierLevel} (${selectedPlan.name}) is ${formatInr(selectedPlan.maxAmount)}.`
      );
      return;
    }

    setError(null);
    setStatusMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          amount: parsedAmount,
          currency,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error ?? "Unable to create payment order.");
        setIsSubmitting(false);
        return;
      }

      if (payload.demoMode && payload.settled) {
        const msg = `Demo deposit settled for Tier ${selectedPlan.tierLevel} (${selectedPlan.name}) · ${formatCurrency(parsedAmount, currency)}.`;
        setStatusMessage(msg);
        onSuccess?.(msg);
        setIsSubmitting(false);
        setOpen(false);
        router.refresh();
        return;
      }

      const scriptLoaded = await loadRazorpayCheckoutScript();
      if (!scriptLoaded || !window.Razorpay || !payload.keyId) {
        router.refresh();
        setError(
          `Order ${payload.orderId} created as PENDING, but Razorpay Checkout could not load in this browser.`
        );
        setIsSubmitting(false);
        return;
      }

      const checkout = new window.Razorpay({
        key: payload.keyId,
        amount: payload.amount,
        currency: payload.currency,
        name: "Meridian Capital",
        description: `Tier ${selectedPlan.tierLevel}: ${selectedPlan.name}`,
        order_id: payload.orderId,
        prefill: payload.prefill,
        theme: { color: "#0f172a" },
        handler: async () => {
          setStatusMessage(
            `Payment captured for order ${payload.orderId}. Confirming webhook settlement...`
          );
          const finalStatus = await pollOrderSettlement(payload.orderId);
          router.refresh();
          const msg =
            finalStatus === "COMPLETED"
              ? `Payment settled for ${selectedPlan.name} (${formatCurrency(parsedAmount, currency)}).`
              : `Payment submitted for order ${payload.orderId}. Position updates automatically upon webhook confirmation.`;
          setStatusMessage(msg);
          onSuccess?.(msg);
          setIsSubmitting(false);
          setOpen(false);
        },
        modal: {
          ondismiss: () => {
            router.refresh();
            setStatusMessage(
              `Order ${payload.orderId} saved as PENDING in your ledger. Complete payment when ready.`
            );
            setIsSubmitting(false);
          },
        },
      });

      checkout.on("payment.failed", (failure) => {
        router.refresh();
        setError(
          failure.error?.description ?? "Payment authorization failed at gateway."
        );
        setIsSubmitting(false);
      });

      setOpen(false);
      checkout.open();
    } catch {
      setError("Network error while creating payment order. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" />
          New Investment
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New Investment Deposit</DialogTitle>
          <DialogDescription>
            Select any of the 10 progressive tiers (₹100 to ₹25L+) or enter an amount to auto-match.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {demoMode && isKycVerified && (
            <Alert className="border-border bg-muted/40 text-foreground">
              <Sparkles className="size-4" />
              <AlertDescription>
                <strong>Demo Settlement Active:</strong> Razorpay gateway is bypassed. Confirmed
                deposits credit your live portfolio and ledger immediately.
              </AlertDescription>
            </Alert>
          )}

          {!isKycVerified && (
            <Alert variant="destructive">
              <ShieldAlert className="size-4" />
              <AlertDescription>
                Your account KYC status is <strong>{kycStatus}</strong>. Only{" "}
                <strong>VERIFIED</strong> clients can create payment orders.
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {statusMessage && (
            <Alert className="border-border bg-muted/50 text-foreground">
              <CheckCircle2 className="size-4" />
              <AlertDescription>{statusMessage}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="plan-select">Investment Tier (1–10)</Label>
            <Select value={selectedPlan?.id ?? ""} onValueChange={handlePlanChange}>
              <SelectTrigger id="plan-select" className="w-full">
                <SelectValue placeholder="Select an investment tier" />
              </SelectTrigger>
              <SelectContent position="popper">
                {sortedPlans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    Tier {plan.tierLevel}: {plan.name} · {plan.expectedRoiPercent.toFixed(1)}% ROI (
                    {plan.maxAmount !== null
                      ? `${formatInr(plan.minAmount)}–${formatInr(plan.maxAmount)}`
                      : `${formatInr(plan.minAmount)}+`}
                    )
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedPlan && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{selectedPlan.riskLevel} RISK</Badge>
                  <span>{selectedPlan.lockInMonths}m lock-in</span>
                  <span>· {selectedPlan.payoutFrequency}</span>
                </div>
                <span className="font-mono tabular-nums">
                  {selectedPlan.maxAmount !== null
                    ? `${formatInr(selectedPlan.minAmount)} – ${formatInr(selectedPlan.maxAmount)}`
                    : `${formatInr(selectedPlan.minAmount)}+`}
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
            <div className="space-y-2">
              <Label htmlFor="invest-amount">Deposit Amount</Label>
              <Input
                id="invest-amount"
                type="number"
                step="any"
                min={0}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                placeholder={selectedPlan ? String(selectedPlan.minAmount) : "100"}
                className="font-mono tabular-nums"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="invest-currency">Currency</Label>
              <Select
                value={currency}
                onValueChange={(val) => handleCurrencyChange(val as DisplayCurrency)}
              >
                <SelectTrigger id="invest-currency" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INR">INR (₹)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {!withinTierRange && isAmountNumeric && autoMatchedPlan && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-foreground">
                <Sparkles className="size-3.5 shrink-0" />
                {formatInr(amountInInr)} matches{" "}
                <strong>
                  Tier {autoMatchedPlan.tierLevel} ({autoMatchedPlan.name})
                </strong>
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  setSelectedPlanId(autoMatchedPlan.id);
                  setError(null);
                }}
              >
                Switch Tier
              </Button>
            </div>
          )}

          {selectedPlan && (
            <div className="rounded-xl border bg-muted/35 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase">
                  <TrendingUp className="size-3.5 text-foreground" />
                  Projected Returns Preview
                </span>
                <span className="font-mono text-xs font-medium tabular-nums">
                  {selectedPlan.expectedRoiPercent.toFixed(1)}%{" "}
                  {selectedPlan.lockInMonths > 0 ? "Target Annual ROI" : "Cycle Yield"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {selectedPlan.lockInMonths > 0
                      ? "Estimated Yield"
                      : `Est. Yield (${selectedPlan.payoutFrequency})`}
                  </p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                    +{formatCurrency(projectedGain, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    {selectedPlan.lockInMonths > 0 ? "Projected Maturity Value" : "Cycle Payout Value"}
                  </p>
                  <p className="mt-0.5 font-mono text-base font-semibold tabular-nums">
                    {formatCurrency(projectedMaturityValue, currency)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                <span>
                  {selectedPlan.lockInMonths > 0
                    ? `Lock-in End Date: ${formatDate(maturityDate)}`
                    : "Lock-In: 0 Days (Instant Liquidity)"}
                </span>
                <span className="font-mono tabular-nums">
                  Default View: {displayCurrency}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !withinTierRange || !isKycVerified}
              className="gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {demoMode ? "Settling Demo Deposit..." : "Creating Gateway Order..."}
                </>
              ) : (
                <>
                  <CreditCard className="size-4" />
                  {demoMode ? "Confirm Demo Deposit" : "Proceed to Razorpay"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
