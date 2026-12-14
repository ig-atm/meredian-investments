"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Check, Clock, TrendingUp } from "lucide-react";

const PREVIEW_SERIES = [
  { time: "10:00", value: 105200 },
  { time: "10:30", value: 107850 },
  { time: "11:00", value: 109400 },
  { time: "11:30", value: 112600 },
  { time: "12:00", value: 115100 },
  { time: "12:30", value: 118900 },
  { time: "13:00", value: 121300 },
  { time: "13:30", value: 124500 },
];

const INITIAL_COUNTDOWN_SECONDS = 28 * 60 + 14; // 28m 14s

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function formatInrExact(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function HeroPortfolioPreview() {
  const [countdown, setCountdown] = React.useState(INITIAL_COUNTDOWN_SECONDS);
  const [valuation, setValuation] = React.useState(124500.0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? INITIAL_COUNTDOWN_SECONDS : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    const ticker = window.setInterval(() => {
      setValuation((prev) => Number((prev + 12.5).toFixed(2)));
    }, 4500);
    return () => window.clearInterval(ticker);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.65, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-xl"
    >
      {/* Floating Top-Right Notification Pill */}
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-4 right-4 z-20 hidden items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-zinc-100 shadow-lg sm:inline-flex"
      >
        <span className="flex size-4 items-center justify-center rounded-full bg-zinc-800 text-zinc-50">
          <Check className="size-3" />
        </span>
        <span className="tabular-nums">Profit Credited: +₹1,450 • Just now</span>
      </motion.div>

      {/* Main Monochrome Neutral Card */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-[#0A0A0A] p-5 shadow-2xl transition-transform duration-500 hover:border-zinc-700 sm:p-6 lg:rotate-[1deg] lg:hover:rotate-0">
        {/* Header: Live Portfolio Valuation */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-zinc-400 uppercase">
              <Activity className="size-3.5 text-zinc-300" />
              Live Portfolio Valuation
            </div>
            <div className="mt-1.5 font-mono text-3xl font-bold tracking-tight text-zinc-50 tabular-nums sm:text-4xl">
              {formatInrExact(valuation)}
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-200 tabular-nums">
            <TrendingUp className="size-3.5 text-zinc-100" />
            +18.4%
          </div>
        </div>

        {/* Crisp White Monochrome Area Chart */}
        <div className="mt-5 h-52 w-full">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 360, height: 200 }}
          >
            <AreaChart
              data={PREVIEW_SERIES}
              margin={{ top: 8, right: 6, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="heroMonochromeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255, 255, 255, 0.15)" />
                  <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="time"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#71717a", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                domain={["dataMin - 4000", "dataMax + 2000"]}
                tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                tick={{ fill: "#71717a", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ stroke: "#3f3f46", strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as { time: string; value: number };
                  return (
                    <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs shadow-xl">
                      <div className="text-zinc-400">{pt.time} IST</div>
                      <div className="mt-0.5 font-mono font-semibold text-zinc-50 tabular-nums">
                        {formatInrExact(pt.value)}
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#FFFFFF"
                strokeWidth={2}
                fill="url(#heroMonochromeFill)"
                isAnimationActive={true}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Active Position Mini-Row + Live Ticking Countdown */}
        <div className="mt-4 flex flex-col justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="size-2 rounded-full bg-white" />
            <div>
              <p className="text-xs font-semibold text-zinc-50">
                Tier 4 •{" "}
                <span className="font-serif text-sm font-medium italic">
                  Wealth Accelerator
                </span>
              </p>
              <p className="text-[11px] text-zinc-500">
                Active Mandate • Auto-Compounding
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-xs text-zinc-100 tabular-nums">
            <Clock className="size-3.5 text-zinc-400" />
            <span>Next Settlement: {formatCountdown(countdown)}</span>
          </div>
        </div>
      </div>

      {/* Mobile Floating Notification Pill */}
      <motion.div
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-zinc-100 sm:hidden"
      >
        <Check className="size-3.5 text-zinc-100" />
        <span className="tabular-nums">Profit Credited: +₹1,450 • Just now</span>
      </motion.div>
    </motion.div>
  );
}
