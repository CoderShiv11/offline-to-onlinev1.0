import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";
import { getAppMode } from "@/lib/app-mode";
import {
  RATE_LIMIT_POLICIES,
  buildRateLimitHeaders,
  checkCompoundingRateLimit,
  getClientIpFromHeaders,
} from "@/lib/rate-limit";

function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/upload") ||
    pathname.startsWith("/api/media") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/auth")
  );
}

export async function middleware(request: NextRequest) {
  const mode = getAppMode();
  const pathname = request.nextUrl.pathname;

  // 1. Strict Surface Isolation between Storefront and Admin containers
  if (mode === "storefront" && isAdminPath(pathname)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  if (mode === "admin") {
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.redirect(url);
    }
    if (!isAdminPath(pathname) && pathname !== "/api/health") {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
  }

  // 2. Compounding Rate Limiting
  const ip = getClientIpFromHeaders(request.headers);

  if (
    pathname === "/admin/login" ||
    pathname === "/admin/forgot-password" ||
    pathname === "/admin/reset-password" ||
    pathname === "/admin/mfa"
  ) {
    // Rate-limit POST/form submissions strictly; allow normal GET page loads with higher limit
    const policy =
      request.method === "POST"
        ? RATE_LIMIT_POLICIES.authStrict
        : RATE_LIMIT_POLICIES.storefrontPage;
    const rl = checkCompoundingRateLimit(`${pathname}:${ip}`, policy);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Retry after ${rl.retryAfterSeconds}s.`,
        },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }
  } else if (
    pathname.startsWith("/api/upload") ||
    pathname.startsWith("/api/media") ||
    pathname.startsWith("/api/admin")
  ) {
    const rl = checkCompoundingRateLimit(
      `admin_api:${ip}`,
      RATE_LIMIT_POLICIES.adminMutation
    );
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Retry after ${rl.retryAfterSeconds}s.`,
        },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }
  } else if (!pathname.startsWith("/api/")) {
    const rl = checkCompoundingRateLimit(
      `page:${ip}`,
      RATE_LIMIT_POLICIES.storefrontPage
    );
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Retry after ${rl.retryAfterSeconds}s.`,
        },
        { status: 429, headers: buildRateLimitHeaders(rl) }
      );
    }
  }

  // 3. Admin Auth & MFA Session Enforcement
  if (pathname.startsWith("/admin")) {
    return await updateSession(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
