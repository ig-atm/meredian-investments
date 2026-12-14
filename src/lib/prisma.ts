import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Resolves the runtime Postgres connection string, preferring `DATABASE_URL_POOLED`
 * in serverless environments when provided, and enabling PgBouncer/connection limits
 * for pooled endpoints (Supabase port 6543, pooler hosts, or Vercel serverless).
 */
function resolveDatasourceUrl(): string | undefined {
  const pooled = process.env.DATABASE_URL_POOLED?.trim();
  const primary = process.env.DATABASE_URL?.trim();
  const postgresFallback = process.env.POSTGRES_URL?.trim();

  const isPg = (val?: string): val is string =>
    Boolean(
      val &&
        (val.startsWith("postgres://") ||
          val.startsWith("postgresql://") ||
          val.startsWith("prisma+postgres://"))
    );

  const raw = isPg(pooled)
    ? pooled
    : isPg(primary)
      ? primary
      : isPg(postgresFallback)
        ? postgresFallback
        : undefined;

  if (!raw) return undefined;

  if (!raw.startsWith("postgres://") && !raw.startsWith("postgresql://")) {
    return raw;
  }

  try {
    const parsed = new URL(raw);
    const isPooler =
      Boolean(pooled && raw === pooled) ||
      parsed.port === "6543" ||
      parsed.hostname.includes("pooler") ||
      parsed.searchParams.get("pgbouncer") === "true";

    if (isPooler) {
      if (
        (parsed.port === "6543" || parsed.hostname.includes("pooler.supabase.com")) &&
        !parsed.searchParams.has("pgbouncer")
      ) {
        parsed.searchParams.set("pgbouncer", "true");
      }
      if (
        (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") &&
        !parsed.searchParams.has("connection_limit")
      ) {
        parsed.searchParams.set("connection_limit", "1");
      }
    }

    return parsed.toString();
  } catch {
    return raw;
  }
}

const datasourceUrl = resolveDatasourceUrl();

/**
 * Singleton Prisma client instance reused across server renders in development
 * to prevent exhausting database connections during Next.js hot reloads.
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
