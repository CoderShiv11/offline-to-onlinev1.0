import { createClient } from "@/utils/supabase/server";
import { isAdminSurfaceEnabled } from "@/lib/app-mode";
import type { AdminRole } from "@/types";

export class AdminAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = "AdminAuthError";
    this.status = status;
  }
}

export async function requireAdminUser() {
  if (!isAdminSurfaceEnabled()) {
    throw new AdminAuthError(
      "Admin operations are disabled on the public storefront.",
      403
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AdminAuthError(
      "Your admin session has expired or is invalid. Please sign in again.",
      401
    );
  }

  let { data: adminRow, error: adminError } = await supabase
    .from("admin_users")
    .select("user_id, email, role")
    .eq("user_id", user.id)
    .maybeSingle();

  // Attempt safe email-matched claim only for verified emails
  if (!adminError && !adminRow && user.email_confirmed_at) {
    const { data: claimed } = await supabase.rpc("claim_shop_admin_access");
    if (claimed) {
      const retry = await supabase
        .from("admin_users")
        .select("user_id, email, role")
        .eq("user_id", user.id)
        .maybeSingle();
      adminRow = retry.data;
      adminError = retry.error;
    }
  }

  if (adminError) {
    throw new AdminAuthError(
      `Authorization check failed: ${adminError.message}`,
      500
    );
  }

  if (!adminRow) {
    throw new AdminAuthError(
      "Unauthorized: This account is not registered as an OTOSolutions or shop administrator.",
      403
    );
  }

  if (
    adminRow.role !== "platform_owner" &&
    adminRow.role !== "shop_admin"
  ) {
    throw new AdminAuthError(
      "Unauthorized: Invalid administrator role assigned to this account.",
      403
    );
  }

  const { data: aalData, error: aalError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const requireTotp = process.env.REQUIRE_ADMIN_TOTP !== "false";
  const needsMfa =
    !aalError &&
    aalData?.currentLevel !== "aal2" &&
    (requireTotp || aalData?.nextLevel === "aal2");

  if (needsMfa) {
    throw new AdminAuthError(
      "Two-factor authentication (TOTP) verification is required for admin access.",
      401
    );
  }

  const role: AdminRole = adminRow.role;

  return {
    supabase,
    user,
    adminEmail: adminRow.email || user.email || "",
    role,
    isPlatformOwner: role === "platform_owner",
  };
}

export async function requirePlatformOwner() {
  const ctx = await requireAdminUser();
  if (!ctx.isPlatformOwner) {
    throw new AdminAuthError(
      "Forbidden: Only the OTOSolutions platform owner can perform this action.",
      403
    );
  }
  return ctx;
}

export async function requireProfileAccess(profileId: string) {
  const ctx = await requireAdminUser();
  if (ctx.isPlatformOwner) {
    return ctx;
  }

  const { data: assignment, error } = await ctx.supabase
    .from("shop_admins")
    .select("id")
    .eq("profile_id", profileId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (error || !assignment) {
    throw new AdminAuthError(
      "Forbidden: You do not have administrative permission for this shop.",
      403
    );
  }

  return ctx;
}
