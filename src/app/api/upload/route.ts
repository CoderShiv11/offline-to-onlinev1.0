import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { AdminAuthError, requirePlatformOwner } from "@/lib/auth-server";
import { logAdminAction } from "@/lib/audit-log";
import {
  MediaSlotExclude,
  SHOP_MEDIA_BUCKET,
  enqueuePendingMediaDeletion,
  extractShopMediaPath,
  isShopScopedStoragePath,
  isStoragePathReferencedInDb,
  removePendingMediaDeletion,
} from "@/lib/storage-cleanup";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type UploadKind = "avatar" | "cover" | "background" | "gallery" | "promo";

function matchesImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/gif") {
    return (
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38 &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) &&
      bytes[5] === 0x61
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();

    const file = formData.get("file");
    const kind = formData.get("kind") as UploadKind | null;
    const profileId = String(formData.get("profileId") ?? "");

    if (!UUID_REGEX.test(profileId)) {
      return NextResponse.json(
        { error: "Invalid profile identifier." },
        { status: 400 }
      );
    }

    if (
      kind !== "avatar" &&
      kind !== "cover" &&
      kind !== "background" &&
      kind !== "gallery" &&
      kind !== "promo"
    ) {
      return NextResponse.json(
        { error: "Invalid upload kind." },
        { status: 400 }
      );
    }

    // Only authenticated platform administrators may upload or replace shop images
    const { supabase, user, adminEmail, role } = await requirePlatformOwner();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Unsupported image type. Allowed formats: JPG, PNG, WebP, and GIF.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Image file size must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const headerBytes = new Uint8Array(arrayBuffer.slice(0, 16));
    if (!matchesImageMagicBytes(headerBytes, file.type)) {
      return NextResponse.json(
        {
          error:
            "File content does not match a valid JPG, PNG, WebP, or GIF image.",
        },
        { status: 400 }
      );
    }

    // Look up current URL & username before upload so old image is preserved on failure
    let previousUrl = "";
    let username = "";
    const { data: prof } = await supabase
      .from("profiles")
      .select("username, profile_image, cover_image")
      .eq("id", profileId)
      .maybeSingle();

    username = prof?.username ?? "";
    if (kind === "avatar" || kind === "cover") {
      previousUrl =
        kind === "avatar" ? prof?.profile_image ?? "" : prof?.cover_image ?? "";
    } else if (kind === "background") {
      const { data: app } = await supabase
        .from("appearance")
        .select("background_image")
        .eq("profile_id", profileId)
        .maybeSingle();
      previousUrl = app?.background_image ?? "";
    }

    const filePath = `profiles/${profileId}/${kind}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    // Step 1 & 2: Upload new image and verify upload succeeded
    const { error: uploadError } = await supabase.storage
      .from(SHOP_MEDIA_BUCKET)
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(SHOP_MEDIA_BUCKET).getPublicUrl(filePath);

    // Step 3: Update database reference (roll back newly uploaded object if DB fails)
    if (kind === "avatar") {
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ profile_image: publicUrl })
        .eq("id", profileId);
      if (dbErr) {
        await supabase.storage.from(SHOP_MEDIA_BUCKET).remove([filePath]);
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
    } else if (kind === "cover") {
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ cover_image: publicUrl, show_cover_image: true })
        .eq("id", profileId);
      if (dbErr) {
        await supabase.storage.from(SHOP_MEDIA_BUCKET).remove([filePath]);
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
    } else if (kind === "background") {
      const { error: dbErr } = await supabase
        .from("appearance")
        .update({
          background_type: "image",
          background_image: publicUrl,
        })
        .eq("profile_id", profileId);
      if (dbErr) {
        await supabase.storage.from(SHOP_MEDIA_BUCKET).remove([filePath]);
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
    }

    // Step 4: Delete old Storage file ONLY if it belongs to this shop and is no longer referenced
    const oldPath = extractShopMediaPath(previousUrl);
    let oldCleanupStatus: "none" | "deleted" | "referenced" | "queued" = "none";

    if (
      oldPath &&
      oldPath !== filePath &&
      isShopScopedStoragePath(oldPath, profileId)
    ) {
      const refCheck = await isStoragePathReferencedInDb(
        supabase,
        profileId,
        oldPath
      );

      if (refCheck.referenced) {
        oldCleanupStatus = "referenced";
      } else {
        const { error: removeOldErr } = await supabase.storage
          .from(SHOP_MEDIA_BUCKET)
          .remove([oldPath]);

        if (removeOldErr) {
          oldCleanupStatus = "queued";
          await enqueuePendingMediaDeletion(supabase, {
            profileId,
            storagePath: oldPath,
            reason: "replace_old_cleanup_failed",
            lastError: removeOldErr.message,
          });
        } else {
          oldCleanupStatus = "deleted";
          await removePendingMediaDeletion(supabase, oldPath);
        }
      }
    }

    revalidatePath("/");
    if (username) revalidatePath(`/${username}`);
    revalidatePath("/admin");

    await logAdminAction({
      supabase,
      actorUserId: user.id,
      actorEmail: adminEmail,
      actorRole: role,
      action: `upload_${kind}_image`,
      resourceType: "media",
      resourceId: filePath,
      profileId,
      beforeState: previousUrl ? { url: previousUrl } : null,
      afterState: { url: publicUrl, path: filePath },
    });

    return NextResponse.json({
      url: publicUrl,
      path: filePath,
      oldCleanupStatus,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json(
        { error: err.message, unauthorized: true },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      profileId?: string;
      kind?: UploadKind;
      currentUrl?: string;
      excludeSlot?: MediaSlotExclude;
    };

    const profileId = String(body.profileId ?? "");
    const kind = body.kind;
    const currentUrl = String(body.currentUrl ?? "");

    if (!UUID_REGEX.test(profileId)) {
      return NextResponse.json(
        { error: "Invalid profile identifier." },
        { status: 400 }
      );
    }

    if (
      kind !== "avatar" &&
      kind !== "cover" &&
      kind !== "background" &&
      kind !== "gallery" &&
      kind !== "promo"
    ) {
      return NextResponse.json(
        { error: "Invalid image kind." },
        { status: 400 }
      );
    }

    // Only authenticated platform administrators may delete images
    const { supabase, user, adminEmail, role } = await requirePlatformOwner();

    const storagePath = extractShopMediaPath(currentUrl);
    if (storagePath && !isShopScopedStoragePath(storagePath, profileId)) {
      return NextResponse.json(
        { error: "Forbidden: Image path does not belong to this shop." },
        { status: 403 }
      );
    }

    const excludeSlot: MediaSlotExclude | undefined =
      body.excludeSlot ??
      (kind === "avatar" || kind === "cover" || kind === "background"
        ? { kind }
        : kind === "promo"
        ? { kind: "promo" }
        : undefined);

    let storagePreserved = false;

    if (storagePath) {
      // Check whether the image is still referenced elsewhere before deleting from Storage
      const refCheck = await isStoragePathReferencedInDb(
        supabase,
        profileId,
        storagePath,
        excludeSlot
      );

      if (refCheck.error) {
        return NextResponse.json(
          { error: `Reference check failed: ${refCheck.error}` },
          { status: 500 }
        );
      }

      if (refCheck.referenced) {
        storagePreserved = true;
      } else {
        // Delete actual file from Supabase Storage BEFORE clearing DB metadata
        const { error: removeErr } = await supabase.storage
          .from(SHOP_MEDIA_BUCKET)
          .remove([storagePath]);

        if (removeErr) {
          await enqueuePendingMediaDeletion(supabase, {
            profileId,
            storagePath,
            reason: "delete_failed",
            lastError: removeErr.message,
          });
          return NextResponse.json(
            {
              error: `Storage deletion failed (queued for retry): ${removeErr.message}`,
              queuedForRetry: true,
            },
            { status: 500 }
          );
        }

        await removePendingMediaDeletion(supabase, storagePath);
      }
    }

    // Clear DB metadata only AFTER successful Storage deletion (or when preserved for another reference)
    if (kind === "avatar") {
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ profile_image: "" })
        .eq("id", profileId);
      if (dbErr) {
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
    } else if (kind === "cover") {
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ cover_image: "", show_cover_image: false })
        .eq("id", profileId);
      if (dbErr) {
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
    } else if (kind === "background") {
      const { error: dbErr } = await supabase
        .from("appearance")
        .update({ background_image: "" })
        .eq("profile_id", profileId);
      if (dbErr) {
        return NextResponse.json({ error: dbErr.message }, { status: 500 });
      }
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
      action: `delete_${kind}_image`,
      resourceType: "media",
      resourceId: storagePath ?? currentUrl,
      profileId,
      beforeState: { url: currentUrl },
      afterState: null,
      metadata: { storagePreserved },
    });

    return NextResponse.json({ ok: true, storagePreserved });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json(
        { error: err.message, unauthorized: true },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 500 }
    );
  }
}
