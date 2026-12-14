"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { formatInr } from "@/lib/format";
import {
  matchPlanForInrAmount,
  type SerializedPlan,
} from "@/lib/portfolio-analytics";

type TierCategory = "ALL" | "STARTER" | "GROWTH" | "HNI";

const CATEGORY_TABS: Array<{ key: TierCategory; label: string }> = [
  { key: "ALL", label: "All 10 Tiers" },
  { key: "STARTER", label: "Starter (₹100–₹15K)" },
  { key: "GROWTH", label: "Growth (₹15K–₹2.5L)" },
  { key: "HNI", label: "HNI & Max (₹2.5L+)" },
];

const SLIDER_MIN_AMOUNT = 100;
const SLIDER_MAX_AMOUNT = 2500000;
const SLIDER_STEPS = 1000;

function getCategoryForTier(tierLevel: number): TierCategory {
  if (tierLevel <= 3) return "STARTER";
  if (tierLevel <= 6) return "GROWTH";
  return "HNI";
}

function sliderPosToAmount(pos: number): number {
  const ratio = Math.min(1, Math.max(0, pos / SLIDER_STEPS));
  const raw =
    SLIDER_MIN_AMOUNT +
    Math.pow(ratio, 3.2) * (SLIDER_MAX_AMOUNT - SLIDER_MIN_AMOUNT);
  if (raw < 1000) return Math.round(raw / 50) * 50 || 100;
  if (raw < 15000) return Math.round(raw / 500) * 500;
  if (raw < 100000) return Math.round(raw / 2500) * 2500;
  if (raw < 500000) return Math.round(raw / 10000) * 10000;
  return Math.round(raw / 50000) * 50000;
}

function amountToSliderPos(amount: number): number {
  const clamped = Math.min(SLIDER_MAX_AMOUNT, Math.max(SLIDER_MIN_AMOUNT, amount));
  const normalized =
    (clamped - SLIDER_MIN_AMOUNT) / (SLIDER_MAX_AMOUNT - SLIDER_MIN_AMOUNT);
  return Math.round(Math.pow(normalized, 1 / 3.2) * SLIDER_STEPS);
}

interface TieredPlansShowcaseProps {
  plans: SerializedPlan[];
  onSelectTier?: (plan: SerializedPlan, amountInr?: number) => void;
}

export function TieredPlansShowcase({
  plans,
  onSelectTier,
}: TieredPlansShowcaseProps) {
  const [category, setCategory] = React.useState<TierCategory>("ALL");
  const [amountInput, setAmountInput] = React.useState<string>("25000");

  const sortedPlans = React.useMemo(
    () => [...plans].sort((a, b) => a.tierLevel - b.tierLevel),
    [plans]
  );

  const parsedAmount = Number(amountInput);
  const safeAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const matchedPlan = React.useMemo(
    () => matchPlanForInrAmount(sortedPlans, safeAmount),
    [sortedPlans, safeAmount]
  );

  const expectedCycleReturnInr = React.useMemo(() => {
    if (!matchedPlan || safeAmount <= 0) return 0;
    return Number(((safeAmount * matchedPlan.expectedRoiPercent) / 100).toFixed(2));
  }, [matchedPlan, safeAmount]);

  const sliderPos = amountToSliderPos(safeAmount || SLIDER_MIN_AMOUNT);
  const sliderPercent = Math.round((sliderPos / SLIDER_STEPS) * 100);

  const visiblePlans = React.useMemo(() => {
    if (category === "ALL") return sortedPlans;
    return sortedPlans.filter((p) => getCategoryForTier(p.tierLevel) === category);
  }, [sortedPlans, category]);

  function buildDashboardHref(planId: string, amount: number): string {
    const cleanAmount = Math.max(100, Math.round(amount));
    return `/dashboard?planId=${encodeURIComponent(planId)}&amount=${cleanAmount}`;
  }

  return (
    <div className="space-y-8">
      {/* 1. Interactive "Amount-to-Tier" Live Calculator Bar */}
      <div
        id="calculator"
        className="scroll-mt-24 rounded-2xl border border-zinc-800 bg-[#0A0A0A] p-6 sm:p-7"
      >
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1.35fr] lg:items-center">
          {/* Left: Amount Input + Solid White Range Slider */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="live-tier-calculator-input"
                className="flex items-center gap-2 text-sm font-semibold text-zinc-50"
              >
                <span className="flex size-7 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-100">
                  <Sparkles className="size-3.5" />
                </span>
                <span className="font-serif text-base font-medium italic text-zinc-50">
                  Amount-to-Tier
                </span>{" "}
                Live Calculator
              </label>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                ₹100 – ₹25,00,000+
              </span>
            </div>

            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-mono text-lg font-semibold text-zinc-300">
                ₹
              </span>
              <input
                id="live-tier-calculator-input"
                type="number"
                min={100}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Enter amount (e.g. 100 or 75000)"
                className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-950 pr-4 pl-9 font-mono text-lg font-semibold text-zinc-50 placeholder:text-zinc-600 tabular-nums outline-none transition-colors focus:border-zinc-500"
              />
            </div>

            {/* Solid White Track & Thumb on bg-zinc-800 Rail */}
            <div className="space-y-2">
              <input
                type="range"
                aria-label="Investment amount slider"
                min={0}
                max={SLIDER_STEPS}
                value={sliderPos}
                onChange={(e) =>
                  setAmountInput(String(sliderPosToAmount(Number(e.target.value))))
                }
                style={{
                  background: `linear-gradient(to right, #FFFFFF 0%, #FFFFFF ${sliderPercent}%, #27272A ${sliderPercent}%, #27272A 100%)`,
                }}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-800 outline-none [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-zinc-950 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-zinc-950 [&::-webkit-slider-thumb]:bg-white"
              />

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                {[100, 5000, 25000, 100000, 500000, 2500000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className={`rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                      safeAmount === preset
                        ? "border-white bg-white font-semibold text-black"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"
                    }`}
                  >
                    {formatInr(preset, { compact: true })}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Matched Tier Metrics + Direct CTA */}
          {matchedPlan ? (
            <div className="grid gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 sm:grid-cols-3 sm:items-center sm:p-5">
              <div>
                <p className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                  Matched Tier
                </p>
                <p className="mt-1 text-base font-semibold text-zinc-50">
                  Tier {matchedPlan.tierLevel} •{" "}
                  <span className="font-serif font-medium italic">
                    {matchedPlan.name}
                  </span>
                </p>
                <span className="mt-1 inline-flex rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                  {matchedPlan.badgeText}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase">
                  Expected Cycle Return
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-zinc-50 tabular-nums">
                  +{formatInr(expectedCycleReturnInr)}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
                  <Clock className="size-3 text-zinc-400" />
                  Settlement: 30–45 mins
                </p>
              </div>

              <div className="flex flex-col justify-center">
                {onSelectTier ? (
                  <button
                    type="button"
                    onClick={() => onSelectTier(matchedPlan, safeAmount)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-3 text-xs font-semibold text-black transition-colors hover:bg-zinc-200"
                  >
                    Invest {formatInr(safeAmount)} Now
                    <ArrowRight className="size-3.5" />
                  </button>
                ) : (
                  <Link
                    href={buildDashboardHref(matchedPlan.id, safeAmount)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-3 text-center text-xs font-semibold text-black transition-colors hover:bg-zinc-200"
                  >
                    Invest {formatInr(safeAmount)} Now
                    <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950 p-5 text-sm text-zinc-400">
              Enter an amount of at least{" "}
              <span className="font-mono font-semibold text-zinc-50">₹100</span> to match one of
              our 10 investment tiers.
            </div>
          )}
        </div>
      </div>

      {/* 2. Category Pill Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5"
          role="tablist"
          aria-label="Investment tier filter"
        >
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-white font-semibold text-black"
                    : "border border-transparent text-zinc-300 hover:bg-zinc-900 hover:text-zinc-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-xs text-zinc-500 tabular-nums">
          Showing {visiblePlans.length} of {sortedPlans.length} tiers
        </span>
      </div>

      {/* 3. 10-Tier Monochrome Dark Card Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePlans.map((plan) => {
          const isMatched = matchedPlan?.id === plan.id;
          const rangeLabel =
            plan.maxAmount !== null
              ? `${formatInr(plan.minAmount)} – ${formatInr(plan.maxAmount)}`
              : `${formatInr(plan.minAmount)}+`;

          return (
            <div
              key={plan.id}
              className={`group relative flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                isMatched
                  ? "border-zinc-500 bg-zinc-900/75"
                  : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-600"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-200">
                    Tier {plan.tierLevel}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isMatched
                        ? "bg-white text-black"
                        : "border border-zinc-800 bg-zinc-900 text-zinc-200"
                    }`}
                  >
                    {plan.badgeText}
                  </span>
                </div>

                <h3 className="mt-3.5 text-lg font-semibold text-zinc-50">{plan.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                  {plan.description}
                </p>

                <div className="mt-4 flex items-baseline justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5">
                  <span className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <TrendingUp className="size-3.5 text-zinc-300" />
                    Expected ROI
                  </span>
                  <span className="font-mono text-xl font-bold text-zinc-50 tabular-nums">
                    +{plan.expectedRoiPercent.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Investment Range</span>
                    <span className="font-mono font-semibold text-zinc-50 tabular-nums">
                      {rangeLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Settlement Window</span>
                    <span className="font-mono text-zinc-200 tabular-nums">30–45 Min</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Liquidity Terms</span>
                    <span className="inline-flex items-center gap-1 font-medium text-zinc-200">
                      <Check className="size-3.5" />
                      Zero Lock-In
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-zinc-800 pt-4">
                {onSelectTier ? (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTier(
                        plan,
                        isMatched && safeAmount > 0 ? safeAmount : plan.minAmount
                      )
                    }
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                      isMatched
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "border border-zinc-800 bg-transparent text-zinc-100 hover:bg-zinc-900"
                    }`}
                  >
                    Select Tier
                    <ArrowRight className="size-3.5" />
                  </button>
                ) : (
                  <Link
                    href={buildDashboardHref(
                      plan.id,
                      isMatched && safeAmount > 0 ? safeAmount : plan.minAmount
                    )}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                      isMatched
                        ? "bg-white text-black hover:bg-zinc-200"
                        : "border border-zinc-800 bg-transparent text-zinc-100 hover:bg-zinc-900"
                    }`}
                  >
                    Select Tier
                    <ArrowRight className="size-3.5" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
