"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import {
  type DisplayCurrency,
  convertCurrency,
  formatCurrency,
  formatDate,
  formatPercent,
} from "@/lib/format";
import {
  buildPortfolioTimeSeries,
  type SerializedPosition,
  type TimeframeKey,
} from "@/lib/portfolio-analytics";

const TIMEFRAMES: TimeframeKey[] = ["1M", "6M", "1Y", "ALL"];

const chartConfig = {
  portfolioValue: {
    label: "Portfolio Valuation",
    color: "var(--chart-1)",
  },
  principalInvested: {
    label: "Principal Deployed",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

interface PortfolioPerformanceChartProps {
  positions: SerializedPosition[];
  displayCurrency: DisplayCurrency;
}

export function PortfolioPerformanceChart({
  positions,
  displayCurrency,
}: PortfolioPerformanceChartProps) {
  const [timeframe, setTimeframe] = React.useState<TimeframeKey>("ALL");

  const series = React.useMemo(() => {
    const rawPoints = buildPortfolioTimeSeries(positions, timeframe);
    return rawPoints.map((pt) => ({
      ...pt,
      portfolioValue: Number(
        convertCurrency(pt.portfolioValue, "USD", displayCurrency).toFixed(2)
      ),
      principalInvested: Number(
        convertCurrency(pt.principalInvested, "USD", displayCurrency).toFixed(2)
      ),
    }));
  }, [positions, timeframe, displayCurrency]);

  const firstNonZero = series.find((p) => p.portfolioValue > 0);
  const latest = series[series.length - 1];
  const windowChange =
    firstNonZero && latest ? latest.portfolioValue - firstNonZero.portfolioValue : 0;
  const windowPct =
    firstNonZero && firstNonZero.portfolioValue > 0
      ? (windowChange / firstNonZero.portfolioValue) * 100
      : 0;

  return (
    <Card className="border-border/70 shadow-xs">
      <CardHeader className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <CardTitle className="text-base font-semibold">
              Portfolio Growth & Valuation Curve
            </CardTitle>
            {series.length > 0 && (
              <span className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {formatPercent(windowPct)} ({timeframe})
              </span>
            )}
          </div>
          <CardDescription>
            Mark-to-market portfolio valuation vs. cumulative capital deployed ({displayCurrency})
          </CardDescription>
        </div>

        <div
          className="inline-flex w-fit items-center rounded-lg border bg-muted/40 p-0.5"
          role="group"
          aria-label="Chart timeframe"
        >
          {TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;
            return (
              <Button
                key={tf}
                type="button"
                size="xs"
                variant={active ? "default" : "ghost"}
                onClick={() => setTimeframe(tf)}
                className="font-mono text-xs tabular-nums"
              >
                {tf}
              </Button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {series.length === 0 ? (
          <div className="flex h-[290px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            No active portfolio history yet. Initiate an investment to begin tracking growth.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[300px] w-full">
            <AreaChart
              data={series}
              margin={{ top: 10, right: 12, left: 6, bottom: 0 }}
            >
              <defs>
                <linearGradient id="fillPortfolioValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-portfolioValue)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--color-portfolioValue)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fillPrincipal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-principalInvested)" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="var(--color-principalInvested)" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/60" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={28}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={72}
                domain={[
                  (dataMin: number) => Math.max(0, Math.floor(dataMin * 0.9)),
                  (dataMax: number) => Math.ceil(dataMax * 1.05 || 1000),
                ]}
                tickFormatter={(value: number) =>
                  formatCurrency(value, displayCurrency, { compact: true })
                }
                className="font-mono tabular-nums"
              />
              <ChartTooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(_, payload) => {
                      const rawDate = payload?.[0]?.payload?.date as string | undefined;
                      return rawDate ? formatDate(rawDate) : "";
                    }}
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {name === "portfolioValue"
                            ? "Portfolio Valuation"
                            : "Principal Deployed"}
                        </span>
                        <span className="font-mono font-medium tabular-nums">
                          {formatCurrency(Number(value), displayCurrency)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Area
                dataKey="principalInvested"
                type="monotone"
                fill="url(#fillPrincipal)"
                stroke="var(--color-principalInvested)"
                strokeWidth={1.75}
                strokeDasharray="4 4"
              />
              <Area
                dataKey="portfolioValue"
                type="monotone"
                fill="url(#fillPortfolioValue)"
                stroke="var(--color-portfolioValue)"
                strokeWidth={2.25}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
