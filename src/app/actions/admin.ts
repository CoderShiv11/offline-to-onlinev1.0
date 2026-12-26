"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AdminAuthError,
  requireAdminUser,
  requirePlatformOwner,
  requireProfileAccess,
} from "@/lib/auth-server";
import { RESERVED_SHOP_SLUGS, sanitizeShopSlug } from "@/lib/branding";
import { THEME_PRESETS } from "@/lib/themes";
import { sanitizeStorefrontConfig } from "@/lib/shop-categories";
import { isSafeImageSource, validateLinkUrl } from "@/lib/url";
import { logAdminAction, type AdminAuditLogRow } from "@/lib/audit-log";
import { createServiceRoleClient } from "@/utils/supabase/server";
import {
  AnalyticsData,
  AppearanceSettings,
  ClickEvent,
  CreateShopInput,
  LinkInput,
  LinkItem,
  PlatformType,
  ShopAdminAssignment,
  ShopProfile,
  ShopWorkspaceData,
  StorefrontConfig,
} from "@/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_PLATFORMS = new Set<PlatformType>([
  "whatsapp",
  "instagram",
  "facebook",
  "youtube",
  "google-reviews",
  "google-maps",
  "website",
  "telegram",
  "phone",
  "email",
  "twitter",
  "linkedin",
  "custom",
]);

function isSafeCssValue(val: string | undefined): boolean {
  if (!val) return true;
  const lower = val.toLowerCase();
  if (
    lower.includes("url(") ||
    lower.includes("expression(") ||
    /[;{}<>\\]/.test(val)
  ) {
    return false;
  }
  return val.length <= 240;
}

const DEFAULT_THEME =
  THEME_PRESETS.find((t) => t.id === "minimal-white")?.settings ??
  THEME_PRESETS[0].settings;

type ActionResult<T = undefined> =
  | ({ ok: true; notice?: string } & (T extends undefined
      ? object
      : { data: T }))
  | { ok: false; error: string; unauthorized?: boolean };

function handleAuthOrError(err: unknown): {
  ok: false;
  error: string;
  unauthorized?: boolean;
} {
  if (err instanceof AdminAuthError) {
    return {
      ok: false,
      error: err.message,
      unauthorized: err.status === 401,
    };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : "Operation failed.",
  };
}

function mapProfileRow(data: Record<string, unknown>): ShopProfile {
  return {
    id: String(data.id),
    shopName: String(data.shop_name ?? ""),
    username: String(data.username ?? ""),
    tagline: String(data.tagline ?? ""),
    description: String(data.description ?? ""),
    address: String(data.address ?? ""),
    profileImage: String(data.profile_image ?? ""),
    coverImage: String(data.cover_image ?? ""),
    showCoverImage: Boolean(data.show_cover_image),
    phone: String(data.phone ?? ""),
    whatsappNumber: String(data.whatsapp_number ?? ""),
    email: String(data.email ?? ""),
    instagramUsername: String(data.instagram_username ?? ""),
    businessHours: String(data.business_hours ?? ""),
    category: String(data.category ?? ""),
    verifiedBadge: Boolean(data.verified_badge),
    isPublished: Boolean(data.is_published),
    createdAt: data.created_at ? String(data.created_at) : undefined,
    updatedAt: data.updated_at ? String(data.updated_at) : undefined,
  };
}

export async function createShopAction(
  input: CreateShopInput
): Promise<ActionResult<ShopWorkspaceData>> {
  try {
    const { supabase } = await requirePlatformOwner();

    const shopName = input.shopName.trim();
    if (!shopName) {
      return { ok: false, error: "Shop name is required." };
    }
    if (shopName.length > 120) {
      return {
        ok: false,
        error: "Shop name must be 120 characters or fewer.",
      };
    }

    const username = sanitizeShopSlug(input.username || shopName);
    if (!username || username.length < 2) {
      return {
        ok: false,
        error:
          "Shop URL slug must contain at least 2 alphanumeric characters.",
      };
    }
    if (RESERVED_SHOP_SLUGS.has(username)) {
      return {
        ok: false,
        error: `The slug "${username}" is reserved by the platform. Please choose another.`,
      };
    }

    const adminEmail = input.adminEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      return {
        ok: false,
        error: "Please enter a valid email address for the shop administrator.",
      };
    }

    const adminPassword = input.adminPassword?.trim() || "";
    if (adminPassword && adminPassword.length < 8) {
      return {
        ok: false,
        error: "Initial shop admin password must be at least 8 characters.",
      };
    }

    const { data: existingSlug } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    if (existingSlug) {
      return {
        ok: false,
        error: `A shop with the URL slug "${username}" already exists.`,
      };
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from("profiles")
      .insert({
        shop_name: shopName,
        username,
        tagline: (input.tagline ?? "").trim().slice(0, 180),
        category: (input.category ?? "").trim().slice(0, 100),
        description: (input.description ?? "").trim().slice(0, 600),
        address: (input.address ?? "").trim().slice(0, 400),
        phone: (input.phone ?? "").trim().slice(0, 40),
        email: adminEmail,
        profile_image: "",
        cover_image: "",
        show_cover_image: false,
        verified_badge: false,
        is_published: input.isPublished ?? true,
      })
      .select("*")
      .single();

    if (profileErr || !profileRow) {
      return {
        ok: false,
        error: profileErr?.message ?? "Failed to create shop.",
      };
    }

    const { data: appRow, error: appErr } = await supabase
      .from("appearance")
      .insert({
        profile_id: profileRow.id,
        theme: DEFAULT_THEME.themeId,
        background_type: DEFAULT_THEME.backgroundType,
        background_color: DEFAULT_THEME.backgroundColor,
        background_gradient: DEFAULT_THEME.backgroundGradient,
        background_image: DEFAULT_THEME.backgroundImage,
        background_overlay_opacity: DEFAULT_THEME.backgroundOverlayOpacity,
        button_color: DEFAULT_THEME.buttonBgColor,
        button_text_color: DEFAULT_THEME.buttonTextColor,
        button_border_color: DEFAULT_THEME.buttonBorderColor,
        text_color: DEFAULT_THEME.textColor,
        muted_text_color: DEFAULT_THEME.mutedTextColor,
        accent_color: DEFAULT_THEME.accentColor,
        card_bg_color: DEFAULT_THEME.cardBgColor,
        button_style: DEFAULT_THEME.buttonRadius,
        button_radius: DEFAULT_THEME.buttonRadius,
        button_shadow: DEFAULT_THEME.buttonShadow,
        font_style: DEFAULT_THEME.fontStyle,
        profile_shape: DEFAULT_THEME.profileShape,
        animation_style: DEFAULT_THEME.animationStyle,
      })
      .select("*")
      .single();

    if (appErr) {
      await supabase.from("profiles").delete().eq("id", profileRow.id);
      return {
        ok: false,
        error: `Failed to initialize shop appearance: ${appErr.message}`,
      };
    }

    let notice: string | undefined;

    // Optional server-side Auth user provisioning when SUPABASE_SERVICE_ROLE_KEY is set
    const serviceClient = createServiceRoleClient();
    if (serviceClient && adminPassword) {
      const { data: createdAuth, error: authCreateErr } =
        await serviceClient.auth.admin.createUser({
          email: adminEmail,
          password: adminPassword,
          email_confirm: true,
        });

      if (authCreateErr && !authCreateErr.message.toLowerCase().includes("already")) {
        notice = `Shop created, but auth user provisioning returned: ${authCreateErr.message}. Create the user in Supabase Auth Dashboard; they will link automatically on sign-in.`;
      } else if (createdAuth?.user) {
        await serviceClient.from("admin_users").upsert(
          {
            user_id: createdAuth.user.id,
            email: adminEmail,
            role: "shop_admin",
          },
          { onConflict: "user_id" }
        );
      }
    } else if (adminPassword && !serviceClient) {
      notice =
        "Shop created and admin email pre-assigned. Set SUPABASE_SERVICE_ROLE_KEY on the server or create the user in Supabase Dashboard → Authentication → Users so they can sign in.";
    }

    const { error: assignErr } = await supabase.rpc("assign_shop_admin", {
      p_profile_id: profileRow.id,
      p_email: adminEmail,
    });

    if (assignErr) {
      notice = `Shop created, but assigning shop admin failed: ${assignErr.message}`;
    }

    const { data: adminRows } = await supabase
      .from("shop_admins")
      .select("*")
      .eq("profile_id", profileRow.id)
      .order("created_at", { ascending: true });

    const admins: ShopAdminAssignment[] = (adminRows ?? []).map((r) => ({
      id: r.id,
      profileId: r.profile_id,
      userId: r.user_id,
      email: r.email,
      createdAt: r.created_at,
    }));

    revalidatePath("/");
    revalidatePath(`/${username}`);
    revalidatePath("/admin");

    return {
      ok: true,
      notice,
      data: {
        profile: mapProfileRow(profileRow),
        links: [],
        appearance: {
          ...DEFAULT_THEME,
          id: appRow?.id,
          profileId: profileRow.id,
        },
        analytics: {
          totalClicks: 0,
          clicksByLink: {},
          history: [],
        },
        admins,
      },
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function toggleShopPublishedAction(
  profileId: string,
  isPublished: boolean
): Promise<ActionResult<ShopProfile>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid shop identifier." };
    }

    const { supabase, user, adminEmail, role } = await requirePlatformOwner();

    const { data: beforeRow } = await supabase
      .from("profiles")
      .select("is_published, username")
      .eq("id", profileId)
      .maybeSingle();

    const { data, error } = await supabase
      .from("profiles")
      .update({ is_published: Boolean(isPublished) })
      .eq("id", profileId)
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Could not update shop status.",
      };
    }

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: isPublished ? "publish_shop" : "unpublish_shop",
      resourceType: "profile",
      resourceId: profileId,
      profileId,
      beforeState: beforeRow ? { is_published: beforeRow.is_published } : null,
      afterState: { is_published: data.is_published },
    });

    revalidatePath("/");
    if (data.username) {
      revalidatePath(`/${data.username}`);
    }
    revalidatePath("/admin");

    return {
      ok: true,
      data: mapProfileRow(data),
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function deleteShopAction(
  profileId: string
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid shop identifier." };
    }

    const { supabase, user, adminEmail, role } = await requirePlatformOwner();

    const { data: target } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", profileId)
      .maybeSingle();

    const { error } = await supabase
      .from("profiles")
      .delete()
      .eq("id", profileId);

    if (error) {
      return { ok: false, error: error.message };
    }

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "delete_shop",
      resourceType: "profile",
      resourceId: profileId,
      profileId,
      beforeState: target ? (target as Record<string, unknown>) : null,
      afterState: null,
    });

    revalidatePath("/");
    if (target?.username) {
      revalidatePath(`/${target.username}`);
    }
    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function assignShopAdminAction(
  profileId: string,
  email: string
): Promise<ActionResult<ShopAdminAssignment[]>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid shop identifier." };
    }

    const { supabase } = await requirePlatformOwner();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: "Please enter a valid email address." };
    }

    const { error } = await supabase.rpc("assign_shop_admin", {
      p_profile_id: profileId,
      p_email: cleanEmail,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data: rows, error: listErr } = await supabase
      .from("shop_admins")
      .select("*")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: true });

    if (listErr) {
      return { ok: false, error: listErr.message };
    }

    revalidatePath("/admin");
    return {
      ok: true,
      data: (rows ?? []).map((r) => ({
        id: r.id,
        profileId: r.profile_id,
        userId: r.user_id,
        email: r.email,
        createdAt: r.created_at,
      })),
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function removeShopAdminAction(
  profileId: string,
  assignmentId: string
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(profileId) || !UUID_REGEX.test(assignmentId)) {
      return { ok: false, error: "Invalid identifier." };
    }

    const { supabase } = await requirePlatformOwner();
    const { error } = await supabase
      .from("shop_admins")
      .delete()
      .eq("id", assignmentId)
      .eq("profile_id", profileId);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function updateProfileAction(
  profileId: string,
  partial: Partial<ShopProfile>
): Promise<ActionResult<ShopProfile>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase, user, adminEmail, role, isPlatformOwner } =
      await requireProfileAccess(profileId);

    const { data: beforeProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", profileId)
      .maybeSingle();

    const updatePayload: Record<string, unknown> = {};

    if (partial.shopName !== undefined) {
      const name = partial.shopName.trim();
      if (!name) return { ok: false, error: "Shop name cannot be empty." };
      if (name.length > 120)
        return { ok: false, error: "Shop name must be 120 characters or fewer." };
      updatePayload.shop_name = name;
    }

    if (partial.username !== undefined) {
      const uname = sanitizeShopSlug(partial.username);
      if (!uname || uname.length < 2) {
        return {
          ok: false,
          error: "Shop URL slug must contain at least 2 alphanumeric characters.",
        };
      }
      if (RESERVED_SHOP_SLUGS.has(uname)) {
        return {
          ok: false,
          error: `The slug "${uname}" is reserved by the platform.`,
        };
      }
      updatePayload.username = uname;
    }

    if (partial.tagline !== undefined) {
      updatePayload.tagline = partial.tagline.trim().slice(0, 180);
    }
    if (partial.description !== undefined) {
      updatePayload.description = partial.description.trim().slice(0, 600);
    }
    if (partial.address !== undefined) {
      updatePayload.address = partial.address.trim().slice(0, 400);
    }
    if (partial.profileImage !== undefined && isPlatformOwner) {
      const img = partial.profileImage.trim();
      if (img && !isSafeImageSource(img)) {
        return { ok: false, error: "Invalid profile image URL." };
      }
      updatePayload.profile_image = img;
    }
    if (partial.coverImage !== undefined && isPlatformOwner) {
      const img = partial.coverImage.trim();
      if (img && !isSafeImageSource(img)) {
        return { ok: false, error: "Invalid cover image URL." };
      }
      updatePayload.cover_image = img;
    }
    if (partial.showCoverImage !== undefined && isPlatformOwner) {
      updatePayload.show_cover_image = Boolean(partial.showCoverImage);
    }
    if (partial.phone !== undefined) {
      updatePayload.phone = partial.phone.trim().slice(0, 40);
    }
    if (partial.whatsappNumber !== undefined) {
      updatePayload.whatsapp_number = partial.whatsappNumber.trim().slice(0, 40);
    }
    if (partial.email !== undefined) {
      const em = partial.email.trim();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        return { ok: false, error: "Please enter a valid contact email." };
      }
      updatePayload.email = em;
    }
    if (partial.instagramUsername !== undefined) {
      updatePayload.instagram_username = partial.instagramUsername
        .trim()
        .replace(/^@/, "")
        .slice(0, 80);
    }
    if (partial.businessHours !== undefined) {
      updatePayload.business_hours = partial.businessHours.trim().slice(0, 120);
    }
    if (partial.category !== undefined) {
      updatePayload.category = partial.category.trim().slice(0, 100);
    }
    if (partial.verifiedBadge !== undefined && isPlatformOwner) {
      updatePayload.verified_badge = Boolean(partial.verifiedBadge);
    }
    if (partial.isPublished !== undefined && isPlatformOwner) {
      updatePayload.is_published = Boolean(partial.isPublished);
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", profileId)
      .select("*")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: error?.message ?? "Could not update shop profile.",
      };
    }

    revalidatePath("/");
    revalidatePath(`/${data.username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "update_profile",
      resourceType: "profile",
      resourceId: profileId,
      profileId,
      beforeState: beforeProfile
        ? (beforeProfile as Record<string, unknown>)
        : null,
      afterState: data as Record<string, unknown>,
    });

    return {
      ok: true,
      data: mapProfileRow(data),
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function createLinkAction(
  profileId: string,
  input: LinkInput
): Promise<ActionResult<LinkItem>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase } = await requireProfileAccess(profileId);

    const title = input.title.trim();
    if (!title) {
      return { ok: false, error: "Link title is required." };
    }
    if (title.length > 100) {
      return { ok: false, error: "Link title must be 100 characters or fewer." };
    }

    const urlCheck = validateLinkUrl(input.url);
    if (!urlCheck.valid) {
      return { ok: false, error: urlCheck.error ?? "Invalid destination URL." };
    }

    const platform = VALID_PLATFORMS.has(input.platform)
      ? input.platform
      : "custom";

    const { data: existingLinks, error: fetchErr } = await supabase
      .from("links")
      .select("id, title, display_order")
      .eq("profile_id", profileId);

    if (fetchErr) {
      return { ok: false, error: fetchErr.message };
    }

    const duplicate = (existingLinks ?? []).some(
      (l) => l.title.trim().toLowerCase() === title.toLowerCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: `A link named "${title}" already exists. Each link must have a unique name.`,
      };
    }

    const maxOrder = (existingLinks ?? []).reduce(
      (max, row) => Math.max(max, row.display_order),
      -1
    );

    const customBgColor = input.customBgColor?.trim() || null;
    const customTextColor = input.customTextColor?.trim() || null;
    if (
      (customBgColor && !isSafeCssValue(customBgColor)) ||
      (customTextColor && !isSafeCssValue(customTextColor))
    ) {
      return { ok: false, error: "Invalid link color value." };
    }

    const { data, error } = await supabase
      .from("links")
      .insert({
        profile_id: profileId,
        title,
        url: urlCheck.normalized,
        description: input.description.trim().slice(0, 160),
        platform,
        icon: platform,
        is_active: Boolean(input.enabled),
        display_order: maxOrder + 1,
        featured: Boolean(input.featured),
        custom_bg_color: customBgColor,
        custom_text_color: customTextColor,
      })
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Failed to create link." };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    return {
      ok: true,
      data: {
        id: data.id,
        profileId: data.profile_id,
        title: data.title,
        url: data.url,
        platform: data.platform as PlatformType,
        icon: data.icon,
        description: data.description ?? "",
        enabled: data.is_active,
        order: data.display_order,
        featured: data.featured,
        customBgColor: data.custom_bg_color ?? undefined,
        customTextColor: data.custom_text_color ?? undefined,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function updateLinkAction(
  linkId: string,
  profileId: string,
  input: Partial<LinkInput>
): Promise<ActionResult<LinkItem>> {
  try {
    if (!UUID_REGEX.test(linkId) || !UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid link or profile identifier." };
    }

    const { supabase } = await requireProfileAccess(profileId);

    const payload: Record<string, unknown> = {};

    if (input.title !== undefined) {
      const title = input.title.trim();
      if (!title) {
        return { ok: false, error: "Link title is required." };
      }

      const { data: siblings } = await supabase
        .from("links")
        .select("id, title")
        .eq("profile_id", profileId);

      const duplicate = (siblings ?? []).some(
        (l) =>
          l.id !== linkId && l.title.trim().toLowerCase() === title.toLowerCase()
      );
      if (duplicate) {
        return {
          ok: false,
          error: `A link named "${title}" already exists. Each link must have a unique name.`,
        };
      }

      payload.title = title;
    }

    if (input.url !== undefined) {
      const urlCheck = validateLinkUrl(input.url);
      if (!urlCheck.valid) {
        return { ok: false, error: urlCheck.error ?? "Invalid destination URL." };
      }
      payload.url = urlCheck.normalized;
    }

    if (input.platform !== undefined) {
      const platform = VALID_PLATFORMS.has(input.platform)
        ? input.platform
        : "custom";
      payload.platform = platform;
      payload.icon = platform;
    }

    if (input.description !== undefined) {
      payload.description = input.description.trim().slice(0, 160);
    }
    if (input.enabled !== undefined) {
      payload.is_active = Boolean(input.enabled);
    }
    if (input.featured !== undefined) {
      payload.featured = Boolean(input.featured);
    }
    if ("customBgColor" in input) {
      const val = input.customBgColor?.trim() || null;
      if (val && !isSafeCssValue(val)) {
        return { ok: false, error: "Invalid link background color value." };
      }
      payload.custom_bg_color = val;
    }
    if ("customTextColor" in input) {
      const val = input.customTextColor?.trim() || null;
      if (val && !isSafeCssValue(val)) {
        return { ok: false, error: "Invalid link text color value." };
      }
      payload.custom_text_color = val;
    }

    const { data, error } = await supabase
      .from("links")
      .update(payload)
      .eq("id", linkId)
      .eq("profile_id", profileId)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Failed to update link." };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    return {
      ok: true,
      data: {
        id: data.id,
        profileId: data.profile_id,
        title: data.title,
        url: data.url,
        platform: data.platform as PlatformType,
        icon: data.icon,
        description: data.description ?? "",
        enabled: data.is_active,
        order: data.display_order,
        featured: data.featured,
        customBgColor: data.custom_bg_color ?? undefined,
        customTextColor: data.custom_text_color ?? undefined,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      },
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function toggleLinkAction(
  linkId: string,
  profileId: string,
  isActive: boolean
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(linkId) || !UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid identifier." };
    }

    const { supabase, user, adminEmail, role } =
      await requireProfileAccess(profileId);
    const { error } = await supabase
      .from("links")
      .update({ is_active: Boolean(isActive) })
      .eq("id", linkId)
      .eq("profile_id", profileId);

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: isActive ? "enable_link" : "disable_link",
      resourceType: "link",
      resourceId: linkId,
      profileId,
      afterState: { is_active: Boolean(isActive) },
    });

    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function deleteLinkAction(
  linkId: string,
  profileId: string
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(linkId) || !UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid identifier." };
    }

    const { supabase, user, adminEmail, role } =
      await requireProfileAccess(profileId);
    const { error } = await supabase
      .from("links")
      .delete()
      .eq("id", linkId)
      .eq("profile_id", profileId);

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "delete_link",
      resourceType: "link",
      resourceId: linkId,
      profileId,
    });

    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function reorderLinksAction(
  profileId: string,
  orderedIds: string[]
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }
    if (orderedIds.some((id) => !UUID_REGEX.test(id))) {
      return { ok: false, error: "Invalid link ID in reorder list." };
    }

    const { supabase, user, adminEmail, role } =
      await requireProfileAccess(profileId);

    const updates = orderedIds.map((id, idx) =>
      supabase
        .from("links")
        .update({ display_order: idx })
        .eq("id", id)
        .eq("profile_id", profileId)
    );

    const results = await Promise.all(updates);
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      return { ok: false, error: failed.error.message };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "reorder_links",
      resourceType: "link",
      profileId,
      afterState: { orderedIds },
    });

    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function updateAppearanceAction(
  profileId: string,
  settings: AppearanceSettings
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase, user, adminEmail, role, isPlatformOwner } =
      await requireProfileAccess(profileId);

    const { data: beforeAppearance } = await supabase
      .from("appearance")
      .select("*")
      .eq("profile_id", profileId)
      .maybeSingle();

    let safeBackgroundImage = settings.backgroundImage;
    if (isPlatformOwner) {
      if (
        safeBackgroundImage &&
        !isSafeImageSource(safeBackgroundImage)
      ) {
        return { ok: false, error: "Invalid background image URL." };
      }
    } else {
      const { data: existingApp } = await supabase
        .from("appearance")
        .select("background_image")
        .eq("profile_id", profileId)
        .maybeSingle();
      safeBackgroundImage = existingApp?.background_image ?? "";
    }

    const cssFields = [
      settings.backgroundColor,
      settings.backgroundGradient,
      settings.buttonBgColor,
      settings.buttonTextColor,
      settings.buttonBorderColor,
      settings.textColor,
      settings.mutedTextColor,
      settings.accentColor,
      settings.cardBgColor,
    ];
    if (cssFields.some((v) => !isSafeCssValue(v))) {
      return {
        ok: false,
        error: "Invalid color or gradient value in appearance settings.",
      };
    }

    const { error } = await supabase.from("appearance").upsert(
      {
        profile_id: profileId,
        theme: settings.themeId,
        background_type:
          settings.backgroundType === "image" ? "image" : "solid",
        background_color: settings.backgroundColor,
        background_gradient: "",
        background_image: safeBackgroundImage,
        background_overlay_opacity: Math.min(
          0.95,
          Math.max(0, Number(settings.backgroundOverlayOpacity) || 0)
        ),
        button_color: settings.buttonBgColor,
        button_text_color: settings.buttonTextColor,
        button_border_color: settings.buttonBorderColor,
        text_color: settings.textColor,
        muted_text_color: settings.mutedTextColor,
        accent_color: settings.accentColor,
        card_bg_color: settings.cardBgColor,
        button_style: settings.buttonRadius,
        button_radius: settings.buttonRadius,
        button_shadow: settings.buttonShadow,
        font_style: settings.fontStyle,
        profile_shape: settings.profileShape,
        animation_style: settings.animationStyle,
      },
      { onConflict: "profile_id" }
    );

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "update_appearance",
      resourceType: "appearance",
      resourceId: profileId,
      profileId,
      beforeState: beforeAppearance
        ? (beforeAppearance as Record<string, unknown>)
        : null,
      afterState: {
        theme: settings.themeId,
        background_type: settings.backgroundType,
        background_color: settings.backgroundColor,
        button_radius: settings.buttonRadius,
        font_style: settings.fontStyle,
      },
    });

    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function updateStorefrontConfigAction(
  profileId: string,
  config: StorefrontConfig
): Promise<ActionResult<StorefrontConfig>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase } = await requirePlatformOwner();
    const sanitized = sanitizeStorefrontConfig(config);
    if (!sanitized) {
      return { ok: false, error: "Invalid storefront configuration." };
    }

    const { error } = await supabase
      .from("appearance")
      .update({ storefront_config: sanitized })
      .eq("profile_id", profileId);

    if (error) {
      if (
        error.message.includes("storefront_config") ||
        error.code === "PGRST204"
      ) {
        return {
          ok: false,
          error:
            "Please run supabase/migrations/008_universal_shop_redesign.sql in Supabase SQL Editor first.",
        };
      }
      return { ok: false, error: error.message };
    }

    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", profileId)
      .maybeSingle();

    revalidatePath("/");
    if (prof?.username) revalidatePath(`/${prof.username}`);
    revalidatePath("/admin");
    return { ok: true, data: sanitized };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function refreshShopAnalyticsAction(
  profileId: string
): Promise<ActionResult<AnalyticsData>> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase } = await requireProfileAccess(profileId);

    const { data: linkRows, error: linksErr } = await supabase
      .from("links")
      .select("id, title, platform")
      .eq("profile_id", profileId);

    if (linksErr) {
      return { ok: false, error: linksErr.message };
    }

    const links = linkRows ?? [];
    if (links.length === 0) {
      return {
        ok: true,
        data: { totalClicks: 0, clicksByLink: {}, history: [] },
      };
    }

    const linkIds = links.map((l) => l.id);
    const linkLookup = new Map(links.map((l) => [l.id, l]));

    const { data: clickRows, error: clicksErr } = await supabase
      .from("link_clicks")
      .select("id, link_id, clicked_at")
      .in("link_id", linkIds)
      .order("clicked_at", { ascending: false })
      .limit(5000);

    if (clicksErr) {
      return { ok: false, error: clicksErr.message };
    }

    const rows = clickRows ?? [];
    const clicksByLink: Record<string, number> = {};
    for (const r of rows) {
      clicksByLink[r.link_id] = (clicksByLink[r.link_id] ?? 0) + 1;
    }

    const history: ClickEvent[] = rows.slice(0, 50).map((r) => {
      const link = linkLookup.get(r.link_id);
      return {
        id: r.id,
        linkId: r.link_id,
        linkTitle: link?.title ?? "Link",
        platform: (VALID_PLATFORMS.has(link?.platform as PlatformType)
          ? link?.platform
          : "custom") as PlatformType,
        timestamp: r.clicked_at,
      };
    });

    return {
      ok: true,
      data: {
        totalClicks: rows.length,
        clicksByLink,
        history,
      },
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function resetAnalyticsAction(
  profileId: string
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(profileId)) {
      return { ok: false, error: "Invalid profile identifier." };
    }

    const { supabase } = await requireProfileAccess(profileId);
    const { data: linkRows, error: linkErr } = await supabase
      .from("links")
      .select("id")
      .eq("profile_id", profileId);

    if (linkErr) {
      return { ok: false, error: linkErr.message };
    }

    const ids = (linkRows ?? []).map((r) => r.id);
    if (ids.length > 0) {
      const { error: delErr } = await supabase
        .from("link_clicks")
        .delete()
        .in("link_id", ids);

      if (delErr) {
        return { ok: false, error: delErr.message };
      }
    }

    revalidatePath("/admin");
    return { ok: true };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function logoutAction() {
  const { supabase, user, adminEmail, role } = await requireAdminUser().catch(
    async () => {
      const { createClient } = await import("@/utils/supabase/server");
      return {
        supabase: await createClient(),
        user: null,
        adminEmail: "",
        role: "",
      };
    }
  );
  if (user) {
    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "admin_logout",
      resourceType: "auth",
      resourceId: user.id,
    });
  }
  await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function getAuditLogsAction(
  limit = 50
): Promise<ActionResult<AdminAuditLogRow[]>> {
  try {
    const { supabase } = await requirePlatformOwner();
    const safeLimit = Math.min(200, Math.max(1, Math.floor(limit)));

    const { data, error } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error) {
      return { ok: false, error: error.message };
    }

    return {
      ok: true,
      data: (data ?? []).map((row) => ({
        id: String(row.id),
        actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
        actorEmail: String(row.actor_email ?? ""),
        actorRole: String(row.actor_role ?? ""),
        action: String(row.action ?? ""),
        resourceType: String(row.resource_type ?? ""),
        resourceId: row.resource_id ? String(row.resource_id) : null,
        profileId: row.profile_id ? String(row.profile_id) : null,
        ipAddress: String(row.ip_address ?? ""),
        userAgent: String(row.user_agent ?? ""),
        beforeState:
          (row.before_state as Record<string, unknown> | null) ?? null,
        afterState:
          (row.after_state as Record<string, unknown> | null) ?? null,
        metadata: (row.metadata as Record<string, unknown>) ?? {},
        createdAt: String(row.created_at),
      })),
    };
  } catch (err) {
    return handleAuthOrError(err);
  }
}

export async function rollbackAuditAction(
  auditLogId: string
): Promise<ActionResult> {
  try {
    if (!UUID_REGEX.test(auditLogId)) {
      return { ok: false, error: "Invalid audit log identifier." };
    }

    const { supabase, user, adminEmail, role } = await requirePlatformOwner();

    const { data: logRow, error: fetchErr } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .eq("id", auditLogId)
      .maybeSingle();

    if (fetchErr || !logRow) {
      return {
        ok: false,
        error: fetchErr?.message ?? "Audit log entry not found.",
      };
    }

    const beforeState = logRow.before_state as Record<string, unknown> | null;
    if (!beforeState) {
      return {
        ok: false,
        error:
          "This action has no before-state snapshot available for rollback.",
      };
    }

    if (
      logRow.resource_type === "profile" &&
      logRow.action !== "delete_shop" &&
      logRow.resource_id
    ) {
      const allowedFields = [
        "shop_name",
        "username",
        "tagline",
        "description",
        "address",
        "profile_image",
        "cover_image",
        "show_cover_image",
        "phone",
        "whatsapp_number",
        "email",
        "instagram_username",
        "business_hours",
        "category",
        "verified_badge",
        "is_published",
      ];
      const restorePayload: Record<string, unknown> = {};
      for (const key of allowedFields) {
        if (key in beforeState) {
          restorePayload[key] = beforeState[key];
        }
      }
      const { error: updErr } = await supabase
        .from("profiles")
        .update(restorePayload)
        .eq("id", logRow.resource_id);
      if (updErr) {
        return { ok: false, error: updErr.message };
      }
    } else if (
      logRow.resource_type === "appearance" &&
      logRow.profile_id
    ) {
      const allowedFields = [
        "theme",
        "background_type",
        "background_color",
        "background_gradient",
        "background_image",
        "background_overlay_opacity",
        "button_color",
        "button_text_color",
        "button_border_color",
        "text_color",
        "muted_text_color",
        "accent_color",
        "card_bg_color",
        "button_style",
        "button_radius",
        "button_shadow",
        "font_style",
        "profile_shape",
        "animation_style",
        "storefront_config",
      ];
      const restorePayload: Record<string, unknown> = {};
      for (const key of allowedFields) {
        if (key in beforeState) {
          restorePayload[key] = beforeState[key];
        }
      }
      const { error: updErr } = await supabase
        .from("appearance")
        .update(restorePayload)
        .eq("profile_id", logRow.profile_id);
      if (updErr) {
        return { ok: false, error: updErr.message };
      }
    } else {
      return {
        ok: false,
        error: `Rollback is not supported for resource type "${logRow.resource_type}" (${logRow.action}).`,
      };
    }

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "rollback_config",
      resourceType: "rollback",
      resourceId: auditLogId,
      profileId: logRow.profile_id ? String(logRow.profile_id) : null,
      beforeState: logRow.after_state as Record<string, unknown> | null,
      afterState: beforeState,
      metadata: {
        rolledBackAction: logRow.action,
        rolledBackResourceType: logRow.resource_type,
      },
    });

    revalidatePath("/");
    revalidatePath("/admin");
    return { ok: true, notice: "Configuration rolled back to previous state." };
  } catch (err) {
    return handleAuthOrError(err);
  }
}
