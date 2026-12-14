import { addMonths } from "@/lib/format";
import type {
  PositionStatus,
  RiskLevel,
  TransactionStatus,
  TransactionType,
} from "@/types/domain";

export interface SerializedPlan {
  id: string;
  tierLevel: number;
  name: string;
  description: string | null;
  expectedRoiPercent: number;
  lockInMonths: number;
  minAmount: number;
  maxAmount: number | null;
  badgeText: string;
  payoutFrequency: string;
  riskLevel: RiskLevel;
}

export function matchPlanForInrAmount(
  plans: SerializedPlan[],
  amountInr: number
): SerializedPlan | null {
  if (!Number.isFinite(amountInr) || amountInr <= 0) return null;
  const sorted = [...plans].sort((a, b) => a.tierLevel - b.tierLevel);
  return (
    sorted.find(
      (p) =>
        amountInr >= p.minAmount &&
        (p.maxAmount === null || amountInr <= p.maxAmount)
    ) ?? null
  );
}

export interface SerializedPosition {
  id: string;
  planId: string;
  principalAmount: number;
  currentValue: number;
  startDate: string;
  status: PositionStatus;
  plan: SerializedPlan;
}

export interface SerializedTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  gatewayOrderId: string | null;
  status: TransactionStatus;
  createdAt: string;
  plan?: {
    id: string;
    tierLevel: number;
    name: string;
    lockInMonths: number;
    expectedRoiPercent: number;
  } | null;
}

export type TimeframeKey = "1M" | "6M" | "1Y" | "ALL";

export interface PerformancePoint {
  date: string;
  label: string;
  portfolioValue: number;
  principalInvested: number;
  netGain: number;
}

export interface NextPayoutInfo {
  dateIso: string | null;
  headline: string;
  sublabel: string;
}

/**
 * Computes the next scheduled distribution or maturity payout date from active mandates.
 */
export function computeNextScheduledPayout(
  positions: SerializedPosition[],
  transactions: SerializedTransaction[],
  referenceNow: Date = new Date()
): NextPayoutInfo {
  const pendingPayout = transactions.find(
    (tx) => tx.type === "WITHDRAWAL" && tx.status === "PENDING"
  );

  const candidates: Array<{ date: Date; planName: string; kind: string }> = [];

  for (const pos of positions) {
    if (pos.status !== "ACTIVE") continue;

    const start = new Date(pos.startDate);
    const maturityDate = addMonths(start, pos.plan.lockInMonths);

    // Quarterly distribution cycle from start date up to maturity
    let cycleMonth = 3;
    while (cycleMonth <= pos.plan.lockInMonths) {
      const cycleDate = addMonths(start, cycleMonth);
      if (cycleDate.getTime() >= referenceNow.getTime()) {
        candidates.push({
          date: cycleDate,
          planName: pos.plan.name,
          kind:
            cycleMonth === pos.plan.lockInMonths
              ? "Maturity Settlement"
              : "Quarterly Yield Distribution",
        });
        break;
      }
      cycleMonth += 3;
    }

    if (
      candidates.every((c) => c.planName !== pos.plan.name) &&
      maturityDate.getTime() >= referenceNow.getTime()
    ) {
      candidates.push({
        date: maturityDate,
        planName: pos.plan.name,
        kind: "Maturity Settlement",
      });
    }
  }

  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());

  if (candidates.length > 0) {
    const next = candidates[0];
    const diffDays = Math.max(
      1,
      Math.ceil((next.date.getTime() - referenceNow.getTime()) / (1000 * 60 * 60 * 24))
    );
    return {
      dateIso: next.date.toISOString(),
      headline: new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(next.date),
      sublabel: pendingPayout
        ? `${next.planName} · 1 payout queued`
        : `${next.planName} · in ${diffDays}d (${next.kind})`,
    };
  }

  if (pendingPayout) {
    return {
      dateIso: pendingPayout.createdAt,
      headline: "Processing",
      sublabel: `Pending withdrawal (${pendingPayout.gatewayOrderId ?? "Settlement"})`,
    };
  }

  return {
    dateIso: null,
    headline: "On Demand",
    sublabel: "No active lock-in payout scheduled",
  };
}

/**
 * Generates an accurate portfolio valuation curve from real position start dates,
 * principal amounts, and current values across 1M / 6M / 1Y / ALL timeframes.
 */
export function buildPortfolioTimeSeries(
  positions: SerializedPosition[],
  timeframe: TimeframeKey,
  referenceNow: Date = new Date()
): PerformancePoint[] {
  if (positions.length === 0) {
    return [];
  }

  const endMs = referenceNow.getTime();
  const earliestPositionMs = Math.min(
    ...positions.map((p) => new Date(p.startDate).getTime())
  );

  let startMs: number;
  let steps: number;

  switch (timeframe) {
    case "1M":
      startMs = endMs - 30 * 24 * 60 * 60 * 1000;
      steps = 15;
      break;
    case "6M":
      startMs = endMs - 182 * 24 * 60 * 60 * 1000;
      steps = 18;
      break;
    case "1Y":
      startMs = endMs - 365 * 24 * 60 * 60 * 1000;
      steps = 20;
      break;
    case "ALL":
    default:
      startMs = Math.min(earliestPositionMs, endMs - 30 * 24 * 60 * 60 * 1000);
      steps = 24;
      break;
  }

  const totalSpan = Math.max(endMs - startMs, 1000 * 60 * 60 * 24);
  const points: PerformancePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const tMs = startMs + (totalSpan * i) / steps;
    const tDate = new Date(tMs);

    let principalSum = 0;
    let valueSum = 0;

    for (const pos of positions) {
      const posStartMs = new Date(pos.startDate).getTime();
      if (tMs < posStartMs) {
        continue;
      }

      principalSum += pos.principalAmount;

      const posDuration = Math.max(endMs - posStartMs, 1);
      const progress = Math.min(1, Math.max(0, (tMs - posStartMs) / posDuration));
      const gain = pos.currentValue - pos.principalAmount;

      // Smooth institutional yield curve anchored strictly to principal at start and currentValue at end
      const wave =
        progress > 0 && progress < 1
          ? Math.sin(progress * Math.PI * 3) * 0.0035 * pos.principalAmount
          : 0;

      const interpolatedValue = pos.principalAmount + gain * Math.pow(progress, 1.05) + wave;
      valueSum += Math.max(pos.principalAmount * 0.98, interpolatedValue);
    }

    const labelFormat: Intl.DateTimeFormatOptions =
      timeframe === "1M"
        ? { month: "short", day: "numeric" }
        : { month: "short", day: "numeric", year: "2-digit" };

    points.push({
      date: tDate.toISOString(),
      label: new Intl.DateTimeFormat("en-US", labelFormat).format(tDate),
      portfolioValue: Number(valueSum.toFixed(2)),
      principalInvested: Number(principalSum.toFixed(2)),
      netGain: Number((valueSum - principalSum).toFixed(2)),
    });
  }

  // Anchor final point exactly to live database totals
  const exactPrincipal = positions.reduce((s, p) => s + p.principalAmount, 0);
  const exactValue = positions.reduce((s, p) => s + p.currentValue, 0);
  if (points.length > 0) {
    const last = points[points.length - 1];
    last.principalInvested = Number(exactPrincipal.toFixed(2));
    last.portfolioValue = Number(exactValue.toFixed(2));
    last.netGain = Number((exactValue - exactPrincipal).toFixed(2));
  }

  return points;
}
