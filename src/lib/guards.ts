import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export class GuardError extends Error {
  status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "GuardError";
    this.status = status;
  }

  toResponse() {
    return NextResponse.json({ error: this.message }, { status: this.status });
  }
}

/**
 * Requires a valid authenticated session. Throws a 401 GuardError otherwise.
 */
export async function requireAuth(): Promise<Session> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new GuardError(401, "Unauthorized: Authentication required.");
  }
  return session;
}

/**
 * Requires an authenticated user whose live database KYC status is VERIFIED.
 * Throws 401 if unauthenticated or 403 if KYC is not VERIFIED.
 */
export async function requireVerifiedClient(): Promise<Session> {
  const session = await requireAuth();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { kycStatus: true },
  });

  if (!user || user.kycStatus !== "VERIFIED") {
    throw new GuardError(
      403,
      "Forbidden: KYC verification is required for this action."
    );
  }

  return session;
}

/**
 * Requires an authenticated user with role === "ADMIN".
 * Throws 401 if unauthenticated or 403 if not an administrator.
 */
export async function requireAdmin(): Promise<Session> {
  const session = await requireAuth();
  if (session.user.role !== "ADMIN") {
    throw new GuardError(
      403,
      "Forbidden: Administrator privileges required."
    );
  }
  return session;
}

export function guardErrorResponse(err: unknown): NextResponse | null {
  if (err instanceof GuardError) {
    return err.toResponse();
  }
  return null;
}

/**
 * Applies a 15 req/min default rate limit keyed by authenticated user ID (when available)
 * or client IP address as a fallback.
 */
export async function enforceUserOrIpRateLimit(
  request: Request,
  scope: string,
  limit = 15,
  windowMs = 60_000
): Promise<NextResponse | null> {
  const session = await auth().catch(() => null);
  return enforceRateLimit(request, {
    scope,
    userId: session?.user?.id ?? null,
    limit,
    windowMs,
  });
}
