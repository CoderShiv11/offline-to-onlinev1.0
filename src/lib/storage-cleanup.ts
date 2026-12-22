import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeStorefrontConfig } from "./shop-categories";

export const SHOP_MEDIA_BUCKET = "shop-media";

export type MediaSlotExclude =
  | { kind: "avatar" }
  | { kind: "cover" }
  | { kind: "background" }
  | { kind: "hero"; id: string }
  | { kind: "gallery"; sectionId: string; itemId: string }
  | { kind: "promo" };

export function extractShopMediaPath(publicUrl: string): string | null {
  if (!publicUrl || typeof publicUrl !== "string") return null;
  const marker = `/storage/v1/object/public/${SHOP_MEDIA_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = publicUrl.slice(idx + marker.length).split("?")[0];
  try {
    const decoded = decodeURIComponent(rawPath);
    if (!decoded || decoded.includes("..") || decoded.includes("\\")) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function isShopScopedStoragePath(
  storagePath: string,
  profileId: string
): boolean {
  return storagePath.startsWith(`profiles/${profileId}/`);
}

interface ProfileImageFields {
  profile_image?: string | null;
  cover_image?: string | null;
}

interface AppearanceImageFields {
  background_image?: string | null;
  storefront_config?: unknown;
}

/**
 * Collects every Storage object path referenced by a shop's profile & appearance,
 * optionally excluding the slot currently being deleted or replaced.
 */
export function collectReferencedStoragePaths(
  profileRow: ProfileImageFields | null | undefined,
  appearanceRow: AppearanceImageFields | null | undefined,
  exclude?: MediaSlotExclude
): Set<string> {
  const paths = new Set<string>();

  const addIfValid = (url: string | null | undefined) => {
    if (!url) return;
    const p = extractShopMediaPath(url);
    if (p) paths.add(p);
  };

  if (profileRow) {
    if (exclude?.kind !== "avatar") addIfValid(profileRow.profile_image);
    if (exclude?.kind !== "cover") addIfValid(profileRow.cover_image);
  }

  if (appearanceRow) {
    if (exclude?.kind !== "background") {
      addIfValid(appearanceRow.background_image);
    }

    const cfg = sanitizeStorefrontConfig(appearanceRow.storefront_config);
    if (cfg) {
      for (const b of cfg.heroBanners) {
        if (exclude?.kind === "hero" && exclude.id === b.id) continue;
        addIfValid(b.url);
      }
      for (const sec of cfg.gallerySections) {
        for (const item of sec.items) {
          if (
            exclude?.kind === "gallery" &&
            exclude.sectionId === sec.id &&
            exclude.itemId === item.id
          ) {
            continue;
          }
          addIfValid(item.url);
        }
      }
      if (exclude?.kind !== "promo") {
        addIfValid(cfg.promoBanner.imageUrl);
      }
    }
  }

  return paths;
}

export async function isStoragePathReferencedInDb(
  supabase: SupabaseClient,
  profileId: string,
  storagePath: string,
  exclude?: MediaSlotExclude
): Promise<{ referenced: boolean; error?: string }> {
  const [{ data: prof, error: profErr }, { data: app, error: appErr }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("profile_image, cover_image")
        .eq("id", profileId)
        .maybeSingle(),
      supabase
        .from("appearance")
        .select("background_image, storefront_config")
        .eq("profile_id", profileId)
        .maybeSingle(),
    ]);

  if (profErr) {
    return { referenced: true, error: profErr.message };
  }
  if (appErr && !appErr.message.includes("storefront_config")) {
    return { referenced: true, error: appErr.message };
  }

  const refs = collectReferencedStoragePaths(prof, app, exclude);
  return { referenced: refs.has(storagePath) };
}

export async function enqueuePendingMediaDeletion(
  supabase: SupabaseClient,
  params: {
    profileId: string;
    storagePath: string;
    reason: string;
    lastError: string;
  }
): Promise<void> {
  try {
    await supabase.from("pending_media_deletions").upsert(
      {
        profile_id: params.profileId,
        bucket_id: SHOP_MEDIA_BUCKET,
        storage_path: params.storagePath,
        reason: params.reason.slice(0, 120),
        last_error: params.lastError.slice(0, 500),
        last_attempted_at: new Date().toISOString(),
      },
      { onConflict: "bucket_id,storage_path" }
    );
  } catch {
    // Queue table may not be migrated yet; never crash request handler
  }
}

export async function removePendingMediaDeletion(
  supabase: SupabaseClient,
  storagePath: string
): Promise<void> {
  try {
    await supabase
      .from("pending_media_deletions")
      .delete()
      .eq("bucket_id", SHOP_MEDIA_BUCKET)
      .eq("storage_path", storagePath);
  } catch {
    // Ignore if queue table not present
  }
}
