import type { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const rateLimited = enforceRateLimit(request, {
    scope: "auth",
    limit: 15,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  const rateLimited = enforceRateLimit(request, {
    scope: "auth",
    limit: 15,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;
  return handlers.POST(request);
}
