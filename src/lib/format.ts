export type DisplayCurrency = "USD" | "INR";

/**
 * Reference institutional FX conversion rate used for dual USD/INR display.
 */
export const USD_TO_INR_RATE = 84.5;

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: DisplayCurrency
): number {
  const from = fromCurrency.toUpperCase() === "INR" ? "INR" : "USD";
  if (from === toCurrency) {
    return amount;
  }
  if (from === "USD" && toCurrency === "INR") {
    return amount * USD_TO_INR_RATE;
  }
  return amount / USD_TO_INR_RATE;
}

export function formatCurrency(
  amount: number,
  currency: string = "USD",
  options?: { compact?: boolean }
): string {
  const normalized = currency.toUpperCase() === "INR" ? "INR" : "USD";
  const locale = normalized === "INR" ? "en-IN" : "en-US";

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalized,
    notation: options?.compact ? "compact" : "standard",
    minimumFractionDigits: options?.compact ? 1 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatInr(
  amount: number,
  options?: { compact?: boolean; decimals?: number }
): string {
  const decimals = options?.decimals ?? (Number.isInteger(amount) ? 0 : 2);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: options?.compact ? "compact" : "standard",
    minimumFractionDigits: options?.compact ? 0 : decimals,
    maximumFractionDigits: options?.compact ? 1 : decimals,
  }).format(amount);
}

export function formatConvertedCurrency(
  amount: number,
  sourceCurrency: string,
  displayCurrency: DisplayCurrency,
  options?: { compact?: boolean }
): string {
  const converted = convertCurrency(amount, sourceCurrency, displayCurrency);
  return formatCurrency(converted, displayCurrency, options);
}

export function formatPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatDate(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(parsed);
}

export function paiseToInr(paise: bigint): number {
  return Number(paise) / 100;
}

export function inrToPaise(amountInr: number): bigint {
  return BigInt(Math.round(amountInr * 100));
}

/**
 * Recursively converts BigInt fields to strings so NextResponse.json()
 * can serialize Prisma models containing BigInt paise columns safely.
 */
export function serializeBigInt<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, value) =>
      typeof value === "bigint" ? value.toString() : value
    )
  ) as T;
}

export function addMonths(date: Date | string, months: number): Date {
  const parsed = typeof date === "string" ? new Date(date) : new Date(date.getTime());
  const targetDay = parsed.getUTCDate();
  parsed.setUTCMonth(parsed.getUTCMonth() + months);
  if (parsed.getUTCDate() !== targetDay) {
    parsed.setUTCDate(0);
  }
  return parsed;
}
