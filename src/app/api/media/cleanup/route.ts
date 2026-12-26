import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, requirePlatformOwner } from "@/lib/auth-server";
import { logAdminAction } from "@/lib/audit-log";
import {
  SHOP_MEDIA_BUCKET,
  collectReferencedStoragePaths,
  isShopScopedStoragePath,
  isStoragePathReferencedInDb,
  removePendingMediaDeletion,
} from "@/lib/storage-cleanup";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requirePlatformOwner();
    const profileId = request.nextUrl.searchParams.get("profileId") ?? "";

    if (!UUID_REGEX.test(profileId)) {
      return NextResponse.json(
        { error: "Valid profileId query parameter is required." },
        { status: 400 }
      );
    }

    const [{ data: pendingRows }, { data: files, error: listErr }, { data: prof }, { data: app }] =
      await Promise.all([
        supabase
          .from("pending_media_deletions")
          .select("*")
          .eq("profile_id", profileId)
          .order("created_at", { ascending: false }),
        supabase.storage
          .from(SHOP_MEDIA_BUCKET)
          .list(`profiles/${profileId}`, { limit: 200 }),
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

    if (listErr) {
      return NextResponse.json({ error: listErr.message }, { status: 500 });
    }

    const referenced = collectReferencedStoragePaths(prof, app);
    const orphanedPaths = (files ?? [])
      .filter((f) => f.name && !f.name.endsWith("/"))
      .map((f) => `profiles/${profileId}/${f.name}`)
      .filter((fullPath) => !referenced.has(fullPath));

    return NextResponse.json({
      pending: pendingRows ?? [],
      orphanedPaths,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json(
        { error: err.message, unauthorized: true },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to inspect media." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user, adminEmail, role } = await requirePlatformOwner();
    const body = (await request.json()) as {
      profileId?: string;
      includeOrphans?: boolean;
    };

    const profileId = String(body.profileId ?? "");
    if (!UUID_REGEX.test(profileId)) {
      return NextResponse.json(
        { error: "Invalid profile identifier." },
        { status: 400 }
      );
    }

    const { data: pendingRows } = await supabase
      .from("pending_media_deletions")
      .select("id, storage_path, attempts")
      .eq("profile_id", profileId);

    const candidatePaths = new Set<string>(
      (pendingRows ?? []).map((r) => r.storage_path)
    );

    if (body.includeOrphans) {
      const [{ data: files }, { data: prof }, { data: app }] = await Promise.all([
        supabase.storage
          .from(SHOP_MEDIA_BUCKET)
          .list(`profiles/${profileId}`, { limit: 200 }),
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

      const referenced = collectReferencedStoragePaths(prof, app);
      for (const f of files ?? []) {
        if (!f.name || f.name.endsWith("/")) continue;
        const fullPath = `profiles/${profileId}/${f.name}`;
        if (!referenced.has(fullPath)) {
          candidatePaths.add(fullPath);
        }
      }
    }

    let deletedCount = 0;
    let skippedReferencedCount = 0;
    const failed: Array<{ path: string; error: string }> = [];

    for (const storagePath of candidatePaths) {
      if (!isShopScopedStoragePath(storagePath, profileId)) {
        continue;
      }

      const refCheck = await isStoragePathReferencedInDb(
        supabase,
        profileId,
        storagePath
      );

      if (refCheck.referenced) {
        skippedReferencedCount += 1;
        await removePendingMediaDeletion(supabase, storagePath);
        continue;
      }

      const { error: removeErr } = await supabase.storage
        .from(SHOP_MEDIA_BUCKET)
        .remove([storagePath]);

      if (removeErr) {
        failed.push({ path: storagePath, error: removeErr.message });
        await supabase
          .from("pending_media_deletions")
          .upsert(
            {
              profile_id: profileId,
              bucket_id: SHOP_MEDIA_BUCKET,
              storage_path: storagePath,
              reason: "cleanup_retry_failed",
              last_error: removeErr.message.slice(0, 500),
              last_attempted_at: new Date().toISOString(),
            },
            { onConflict: "bucket_id,storage_path" }
          );
      } else {
        deletedCount += 1;
        await removePendingMediaDeletion(supabase, storagePath);
      }
    }

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: "cleanup_orphaned_media",
      resourceType: "media",
      profileId,
      metadata: {
        deletedCount,
        skippedReferencedCount,
        failedCount: failed.length,
      },
    });

    return NextResponse.json({
      ok: failed.length === 0,
      deletedCount,
      skippedReferencedCount,
      failed,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json(
        { error: err.message, unauthorized: true },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cleanup failed." },
      { status: 500 }
    );
  }
}
