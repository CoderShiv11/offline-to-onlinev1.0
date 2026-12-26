export interface RuntimeEnvSummary {
  mode: "all" | "storefront" | "admin";
  supabaseUrlConfigured: boolean;
  supabaseAnonKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  requireAdminTotp: boolean;
  redisConfigured: boolean;
}

function resolveAppMode(): "all" | "storefront" | "admin" {
  const raw = process.env.APP_MODE?.trim().toLowerCase();
  if (raw === "storefront" || raw === "admin") {
    return raw;
  }
  return "all";
}

function isNonPlaceholder(value: string | undefined): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return !/^(placeholder|your-|example)/i.test(trimmed);
}

export function getRuntimeEnvSummary(): RuntimeEnvSummary {
  const mode = resolveAppMode();
  return {
    mode,
    supabaseUrlConfigured: isNonPlaceholder(
      process.env.NEXT_PUBLIC_SUPABASE_URL
    ),
    supabaseAnonKeyConfigured: isNonPlaceholder(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ),
    serviceRoleConfigured: isNonPlaceholder(
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
    requireAdminTotp: process.env.REQUIRE_ADMIN_TOTP !== "false",
    redisConfigured: isNonPlaceholder(process.env.REDIS_URL),
  };
}

export function assertRuntimeEnvForMode(): void {
  const summary = getRuntimeEnvSummary();
  if (!summary.supabaseUrlConfigured || !summary.supabaseAnonKeyConfigured) {
    throw new Error(
      "Missing runtime Supabase configuration (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)."
    );
  }
  if (summary.mode === "storefront" && summary.serviceRoleConfigured) {
    throw new Error(
      "Security violation: SUPABASE_SERVICE_ROLE_KEY must NOT be provided to the storefront container."
    );
  }
}
