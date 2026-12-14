import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import authConfig from "@/auth.config";
import { enforceRateLimit } from "@/lib/rate-limit";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const session = req.auth;
  const isLoggedIn = Boolean(session?.user);
  const role = session?.user?.role;

  const isDashboardRoute = nextUrl.pathname.startsWith("/dashboard");
  const isAdminRoute = nextUrl.pathname.startsWith("/admin");
  const isAdminApiRoute = nextUrl.pathname.startsWith("/api/admin");
  const isPortfolioApiRoute = nextUrl.pathname.startsWith("/api/portfolio");
  const isDashboardApiRoute = nextUrl.pathname.startsWith("/api/dashboard");
  const isPaymentsApiRoute = nextUrl.pathname.startsWith("/api/payments");
  const isBankOrWithdrawApiRoute =
    nextUrl.pathname.startsWith("/api/bank-accounts") ||
    nextUrl.pathname.startsWith("/api/withdrawals");
  const isAuthPage =
    nextUrl.pathname === "/login" || nextUrl.pathname === "/register";

  if (isAdminApiRoute) {
    if (!isLoggedIn) {
      if (
        nextUrl.pathname === "/api/payments/create-order" ||
        nextUrl.pathname === "/api/withdrawals/request"
      ) {
        const rateLimited = enforceRateLimit(req, {
          scope: `unauth:${nextUrl.pathname}`,
          limit: 15,
          windowMs: 60_000,
        });
        if (rateLimited) return rateLimited;
      }
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Administrator privileges required" },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  if (
    isPortfolioApiRoute ||
    isDashboardApiRoute ||
    isPaymentsApiRoute ||
    isBankOrWithdrawApiRoute
  ) {
    if (!isLoggedIn) {
      if (
        nextUrl.pathname === "/api/payments/create-order" ||
        nextUrl.pathname === "/api/withdrawals/request"
      ) {
        const rateLimited = enforceRateLimit(req, {
          scope: `unauth:${nextUrl.pathname}`,
          limit: 15,
          windowMs: 60_000,
        });
        if (rateLimited) return rateLimited;
      }
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (isAdminRoute) {
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", nextUrl);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
    return NextResponse.next();
  }

  if (isDashboardRoute) {
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", nextUrl);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "CLIENT" && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
    return NextResponse.next();
  }

  if (isAuthPage && isLoggedIn) {
    const destination = role === "ADMIN" ? "/admin" : "/dashboard";
    return NextResponse.redirect(new URL(destination, nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/api/admin/:path*",
    "/api/portfolio/:path*",
    "/api/dashboard/:path*",
    "/api/payments/:path*",
    "/api/bank-accounts/:path*",
    "/api/withdrawals/:path*",
  ],
};
