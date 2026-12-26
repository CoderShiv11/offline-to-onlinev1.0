import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicConfig } from "./config";

const PUBLIC_ADMIN_AUTH_ROUTES = new Set([
  "/admin/login",
  "/admin/forgot-password",
  "/admin/reset-password",
]);

function toSessionCookieOptions<T extends { maxAge?: number; expires?: Date }>(
  options: T
): T {
  if (options.maxAge === 0) {
    return options;
  }
  const rest = { ...options };
  delete rest.maxAge;
  delete rest.expires;
  return rest;
}

function redirectWithSessionCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  redirectResponse.headers.set(
    "Cache-Control",
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const cfg = getSupabasePublicConfig();
  const pathname = request.nextUrl.pathname;

  if (!pathname.startsWith("/admin")) {
    return supabaseResponse;
  }

  const isProtectedAdminRoute = !PUBLIC_ADMIN_AUTH_ROUTES.has(pathname);

  supabaseResponse.headers.set(
    "Cache-Control",
    "private, no-cache, no-store, must-revalidate, max-age=0"
  );

  if (!cfg) {
    if (isProtectedAdminRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("error", "config");
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(cfg.url, cfg.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        if (pathname.startsWith("/admin")) {
          supabaseResponse.headers.set(
            "Cache-Control",
            "private, no-cache, no-store, must-revalidate, max-age=0"
          );
        }
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(
            name,
            value,
            toSessionCookieOptions(options)
          )
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAuthorizedAdmin = false;
  let adminLookupError = false;

  if (user) {
    let { data: adminRow, error: adminErr } = await supabase
      .from("admin_users")
      .select("user_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!adminErr && !adminRow && user.email_confirmed_at) {
      const { data: claimed, error: claimErr } = await supabase.rpc(
        "claim_shop_admin_access"
      );
      if (!claimErr && claimed) {
        const retry = await supabase
          .from("admin_users")
          .select("user_id, role")
          .eq("user_id", user.id)
          .maybeSingle();
        adminRow = retry.data;
        adminErr = retry.error;
      }
    }

    if (adminErr) {
      adminLookupError = true;
    } else if (
      adminRow &&
      (adminRow.role === "platform_owner" || adminRow.role === "shop_admin")
    ) {
      isAuthorizedAdmin = true;
    }
  }

  if (isProtectedAdminRoute) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      return redirectWithSessionCookies(url, supabaseResponse);
    }

    if (adminLookupError) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("error", "db_error");
      return redirectWithSessionCookies(url, supabaseResponse);
    }

    if (!isAuthorizedAdmin) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/admin/login";
      url.searchParams.set("error", "unauthorized");
      return redirectWithSessionCookies(url, supabaseResponse);
    }

    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const requireTotp = process.env.REQUIRE_ADMIN_TOTP !== "false";
    const needsMfa =
      aalData?.currentLevel !== "aal2" &&
      (requireTotp || aalData?.nextLevel === "aal2");

    if (pathname !== "/admin/mfa" && needsMfa) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin/mfa";
      return redirectWithSessionCookies(url, supabaseResponse);
    }

    if (pathname === "/admin/mfa" && !needsMfa) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return redirectWithSessionCookies(url, supabaseResponse);
    }
  }

  if (pathname === "/admin/login" && user && isAuthorizedAdmin) {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const requireTotp = process.env.REQUIRE_ADMIN_TOTP !== "false";
    const needsMfa =
      aalData?.currentLevel !== "aal2" &&
      (requireTotp || aalData?.nextLevel === "aal2");

    const url = request.nextUrl.clone();
    url.pathname = needsMfa ? "/admin/mfa" : "/admin";
    return redirectWithSessionCookies(url, supabaseResponse);
  }

  return supabaseResponse;
}
