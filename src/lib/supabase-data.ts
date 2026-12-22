import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AdminRole,
  AnalyticsData,
  AnimationStyle,
  AppearanceSettings,
  BackgroundType,
  ButtonRadius,
  ButtonShadow,
  ClickEvent,
  FontStyle,
  LinkItem,
  PlatformType,
  ProfileShape,
  ShopAdminAssignment,
  ShopProfile,
  ShopWorkspaceData,
  ThemeId,
} from "@/types";
import { THEME_PRESETS } from "./themes";
import { sanitizeStorefrontConfig } from "./shop-categories";
import { getSupabasePublicConfig } from "@/utils/supabase/config";
import { createPublicClient } from "@/utils/supabase/server";

const DEFAULT_THEME =
  THEME_PRESETS.find((t) => t.id === "dark-premium")?.settings ??
  THEME_PRESETS[0].settings;

interface DbProfileRow {
  id: string;
  shop_name: string;
  username: string;
  tagline: string;
  description: string;
  address: string;
  profile_image: string;
  cover_image: string;
  show_cover_image: boolean;
  phone: string;
  whatsapp_number: string;
  email: string;
  instagram_username: string;
  business_hours: string;
  category: string;
  verified_badge: boolean;
  is_published: boolean;
  created_at?: string;
  updated_at?: string;
}

interface DbLinkRow {
  id: string;
  profile_id: string;
  title: string;
  url: string;
  description: string;
  platform: string;
  icon: string;
  is_active: boolean;
  display_order: number;
  featured: boolean;
  custom_bg_color: string | null;
  custom_text_color: string | null;
  created_at: string;
  updated_at: string;
}

interface DbAppearanceRow {
  id: string;
  profile_id: string;
  theme: string;
  background_type: string;
  background_color: string;
  background_gradient: string;
  background_image: string;
  background_overlay_opacity: number;
  button_color: string;
  button_text_color: string;
  button_border_color: string;
  text_color: string;
  muted_text_color: string;
  accent_color: string;
  card_bg_color: string;
  button_style: string;
  button_radius: string;
  button_shadow: string;
  font_style: string;
  profile_shape: string;
  animation_style: string;
  storefront_config?: unknown;
}

interface DbClickRow {
  id: string;
  link_id: string;
  clicked_at: string;
}

interface DbShopAdminRow {
  id: string;
  profile_id: string;
  user_id: string | null;
  email: string;
  created_at: string;
}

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

function mapProfile(row: DbProfileRow): ShopProfile {
  return {
    id: String(row.id),
    shopName: row.shop_name ?? "",
    username: row.username ?? "",
    tagline: row.tagline ?? "",
    description: row.description ?? "",
    address: row.address ?? "",
    profileImage: row.profile_image ?? "",
    coverImage: row.cover_image ?? "",
    showCoverImage: Boolean(row.show_cover_image),
    phone: row.phone ?? "",
    whatsappNumber: row.whatsapp_number ?? "",
    email: row.email ?? "",
    instagramUsername: row.instagram_username ?? "",
    businessHours: row.business_hours ?? "",
    category: row.category ?? "",
    verifiedBadge: Boolean(row.verified_badge),
    isPublished: row.is_published !== false,
    createdAt: row.created_at ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  };
}

function mapLink(row: DbLinkRow): LinkItem {
  const platform = VALID_PLATFORMS.has(row.platform as PlatformType)
    ? (row.platform as PlatformType)
    : "custom";

  return {
    id: String(row.id),
    profileId: String(row.profile_id),
    title: row.title ?? "",
    url: row.url ?? "",
    platform,
    icon: row.icon || platform,
    description: row.description ?? "",
    enabled: row.is_active !== false,
    order: Number.isFinite(row.display_order) ? row.display_order : 0,
    featured: Boolean(row.featured),
    customBgColor: row.custom_bg_color ?? undefined,
    customTextColor: row.custom_text_color ?? undefined,
    createdAt: row.created_at ?? "",
    updatedAt: row.updated_at ?? "",
  };
}

function mapAppearance(
  row: DbAppearanceRow | null | undefined,
  profileId: string
): AppearanceSettings {
  if (!row) {
    return { ...DEFAULT_THEME, profileId };
  }
  const validThemes = new Set(THEME_PRESETS.map((t) => t.id));
  return {
    id: row.id,
    profileId: row.profile_id,
    themeId: validThemes.has(row.theme as ThemeId)
      ? (row.theme as ThemeId)
      : DEFAULT_THEME.themeId,
    backgroundType: (["solid", "gradient", "image"].includes(row.background_type)
      ? row.background_type
      : DEFAULT_THEME.backgroundType) as BackgroundType,
    backgroundColor: row.background_color || DEFAULT_THEME.backgroundColor,
    backgroundGradient:
      row.background_gradient || DEFAULT_THEME.backgroundGradient,
    backgroundImage: row.background_image || "",
    backgroundOverlayOpacity: Number(
      row.background_overlay_opacity ?? DEFAULT_THEME.backgroundOverlayOpacity
    ),
    buttonBgColor: row.button_color || DEFAULT_THEME.buttonBgColor,
    buttonTextColor: row.button_text_color || DEFAULT_THEME.buttonTextColor,
    buttonBorderColor:
      row.button_border_color || DEFAULT_THEME.buttonBorderColor,
    buttonRadius: (["none", "sm", "md", "lg", "full"].includes(row.button_radius)
      ? row.button_radius
      : DEFAULT_THEME.buttonRadius) as ButtonRadius,
    buttonShadow: (["none", "soft", "medium", "glow", "hard"].includes(
      row.button_shadow
    )
      ? row.button_shadow
      : DEFAULT_THEME.buttonShadow) as ButtonShadow,
    textColor: row.text_color || DEFAULT_THEME.textColor,
    mutedTextColor: row.muted_text_color || DEFAULT_THEME.mutedTextColor,
    accentColor: row.accent_color || DEFAULT_THEME.accentColor,
    cardBgColor: row.card_bg_color || DEFAULT_THEME.cardBgColor,
    fontStyle: (["sans", "jakarta", "playfair", "space", "mono"].includes(
      row.font_style
    )
      ? row.font_style
      : DEFAULT_THEME.fontStyle) as FontStyle,
    profileShape: (["circle", "rounded", "square"].includes(row.profile_shape)
      ? row.profile_shape
      : DEFAULT_THEME.profileShape) as ProfileShape,
    animationStyle: (["none", "fade", "slide", "pop"].includes(
      row.animation_style
    )
      ? row.animation_style
      : DEFAULT_THEME.animationStyle) as AnimationStyle,
    storefrontConfig: sanitizeStorefrontConfig(row.storefront_config),
  };
}

function mapShopAdmin(row: DbShopAdminRow): ShopAdminAssignment {
  return {
    id: row.id,
    profileId: row.profile_id,
    userId: row.user_id,
    email: row.email,
    createdAt: row.created_at,
  };
}

export type PublishedShopsResult =
  | { status: "ok"; shops: ShopProfile[] }
  | { status: "unconfigured"; error: string }
  | { status: "error"; error: string };

export const getPublishedShops = cache(async (): Promise<PublishedShopsResult> => {
  if (!getSupabasePublicConfig()) {
    return {
      status: "unconfigured",
      error:
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, shop_name, username, tagline, description, address, profile_image, category, verified_badge, is_published, created_at"
      )
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .returns<DbProfileRow[]>();

    if (error) {
      return { status: "error", error: error.message };
    }

    return {
      status: "ok",
      shops: (data ?? []).map(mapProfile),
    };
  } catch (err) {
    return {
      status: "error",
      error: err instanceof Error ? err.message : "Failed to load shops.",
    };
  }
});

export type PublicShopResult =
  | {
      status: "ok";
      profile: ShopProfile;
      links: LinkItem[];
      appearance: AppearanceSettings;
    }
  | { status: "unconfigured"; error: string }
  | { status: "not_found" }
  | { status: "error"; error: string };

export const getPublicShopBySlug = cache(async (
  slug: string
): Promise<PublicShopResult> => {
  if (!getSupabasePublicConfig()) {
    return {
      status: "unconfigured",
      error:
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) {
    return { status: "not_found" };
  }

  try {
    const supabase = createPublicClient();

    const { data: profileRow, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("is_published", true)
      .ilike("username", normalizedSlug)
      .limit(1)
      .maybeSingle<DbProfileRow>();

    if (profileError) {
      return { status: "error", error: profileError.message };
    }

    if (!profileRow) {
      return { status: "not_found" };
    }

    const [
      { data: linkRows, error: linksError },
      { data: appearanceRow, error: appError },
    ] = await Promise.all([
      supabase
        .from("links")
        .select("*")
        .eq("profile_id", profileRow.id)
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .returns<DbLinkRow[]>(),
      supabase
        .from("appearance")
        .select("*")
        .eq("profile_id", profileRow.id)
        .maybeSingle<DbAppearanceRow>(),
    ]);

    if (linksError) {
      return { status: "error", error: linksError.message };
    }
    if (appError) {
      return { status: "error", error: appError.message };
    }

    return {
      status: "ok",
      profile: mapProfile(profileRow),
      links: (linkRows ?? []).map(mapLink),
      appearance: mapAppearance(appearanceRow, profileRow.id),
    };
  } catch (err) {
    return {
      status: "error",
      error: err instanceof Error ? err.message : "Failed to load shop data.",
    };
  }
});

export async function getAdminConsoleData(
  supabase: SupabaseClient,
  role: AdminRole,
  userId: string
): Promise<{
  shops: ShopWorkspaceData[];
}> {
  let profileRows: DbProfileRow[] = [];

  if (role === "platform_owner") {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: true })
      .returns<DbProfileRow[]>();

    if (error) {
      throw new Error(`Failed to fetch shops: ${error.message}`);
    }
    profileRows = data ?? [];
  } else {
    const { data: assignedRows, error: assignErr } = await supabase
      .from("shop_admins")
      .select("profile_id")
      .eq("user_id", userId);

    if (assignErr) {
      throw new Error(
        `Failed to fetch assigned shop permissions: ${assignErr.message}`
      );
    }

    const assignedIds = (assignedRows ?? []).map((r) => r.profile_id);
    if (assignedIds.length === 0) {
      return { shops: [] };
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .in("id", assignedIds)
      .order("created_at", { ascending: true })
      .returns<DbProfileRow[]>();

    if (error) {
      throw new Error(`Failed to fetch assigned shops: ${error.message}`);
    }
    profileRows = data ?? [];
  }

  if (profileRows.length === 0) {
    return { shops: [] };
  }

  const profileIds = profileRows.map((p) => p.id);

  const [
    { data: allLinkRows, error: linksError },
    { data: allAppearanceRows, error: appError },
    { data: allShopAdminRows, error: adminsError },
  ] = await Promise.all([
    supabase
      .from("links")
      .select("*")
      .in("profile_id", profileIds)
      .order("display_order", { ascending: true })
      .returns<DbLinkRow[]>(),
    supabase
      .from("appearance")
      .select("*")
      .in("profile_id", profileIds)
      .returns<DbAppearanceRow[]>(),
    supabase
      .from("shop_admins")
      .select("*")
      .in("profile_id", profileIds)
      .order("created_at", { ascending: true })
      .returns<DbShopAdminRow[]>(),
  ]);

  if (linksError) {
    throw new Error(`Failed to fetch links: ${linksError.message}`);
  }
  if (appError) {
    throw new Error(`Failed to fetch appearance settings: ${appError.message}`);
  }
  if (adminsError) {
    throw new Error(
      `Failed to fetch shop administrators: ${adminsError.message}`
    );
  }

  const mappedLinks = (allLinkRows ?? []).map(mapLink);
  const linkIds = mappedLinks.map((l) => l.id);
  const linkLookup = new Map(mappedLinks.map((l) => [l.id, l]));

  let clickRows: DbClickRow[] = [];
  if (linkIds.length > 0) {
    const { data: clicksData, error: clicksError } = await supabase
      .from("link_clicks")
      .select("id, link_id, clicked_at")
      .in("link_id", linkIds)
      .order("clicked_at", { ascending: false })
      .limit(5000)
      .returns<DbClickRow[]>();

    if (clicksError) {
      throw new Error(`Failed to load click analytics: ${clicksError.message}`);
    }
    clickRows = clicksData ?? [];
  }

  const appearanceByProfile = new Map(
    (allAppearanceRows ?? []).map((a) => [a.profile_id, a])
  );

  const shops: ShopWorkspaceData[] = profileRows.map((profRow) => {
    const profile = mapProfile(profRow);
    const links = mappedLinks.filter((l) => l.profileId === profile.id);
    const profileLinkIds = new Set(links.map((l) => l.id));
    const profileClicks = clickRows.filter((c) => profileLinkIds.has(c.link_id));

    const clicksByLink: Record<string, number> = {};
    for (const c of profileClicks) {
      clicksByLink[c.link_id] = (clicksByLink[c.link_id] ?? 0) + 1;
    }

    const history: ClickEvent[] = profileClicks.slice(0, 50).map((c) => {
      const link = linkLookup.get(c.link_id);
      return {
        id: c.id,
        linkId: c.link_id,
        linkTitle: link?.title ?? "Link",
        platform: link?.platform ?? "custom",
        timestamp: c.clicked_at,
      };
    });

    const analytics: AnalyticsData = {
      totalClicks: profileClicks.length,
      clicksByLink,
      history,
    };

    const admins = (allShopAdminRows ?? [])
      .filter((a) => a.profile_id === profile.id)
      .map(mapShopAdmin);

    return {
      profile,
      links,
      appearance: mapAppearance(
        appearanceByProfile.get(profile.id),
        profile.id
      ),
      analytics,
      admins,
    };
  });

  return { shops };
}
