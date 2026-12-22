"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Clock,
  Globe,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import { AppearanceSettings, LinkItem, ShopProfile } from "@/types";
import { isSafeImageSource } from "@/lib/url";
import { useToast } from "@/context/ToastContext";
import { SafeImage } from "@/components/ui/SafeImage";
import { Switch } from "@/components/ui/Switch";
import { LivePhonePreview } from "./LivePhonePreview";
import { ShopDirectoryPanel } from "./ShopDirectoryPanel";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

interface ProfileSectionProps {
  profile: ShopProfile;
  shops?: ShopProfile[];
  isPlatformOwner?: boolean;
  onSelectShop?: (shopId: string) => void;
  onToggleShopStatus?: (shopId: string, isPublished: boolean) => Promise<void>;
  onDeleteShop?: (shopId: string) => Promise<void>;
  links: LinkItem[];
  appearance: AppearanceSettings;
  onSaveProfile: (
    partial: Partial<ShopProfile>
  ) => Promise<{ ok: boolean; error?: string }>;
  onImageUploaded: (field: "profileImage" | "coverImage", url: string) => void;
  onUnauthorized: () => void;
}

function normalizeProfile(p: ShopProfile): ShopProfile {
  return {
    ...p,
    shopName: p.shopName ?? "",
    username: p.username ?? "",
    tagline: p.tagline ?? "",
    description: p.description ?? "",
    address: p.address ?? "",
    profileImage: p.profileImage ?? "",
    coverImage: p.coverImage ?? "",
    showCoverImage: Boolean(p.showCoverImage),
    phone: p.phone ?? "",
    whatsappNumber: p.whatsappNumber ?? "",
    email: p.email ?? "",
    instagramUsername: p.instagramUsername ?? "",
    businessHours: p.businessHours ?? "",
    category: p.category ?? "",
    verifiedBadge: Boolean(p.verifiedBadge),
    isPublished: p.isPublished !== false,
  };
}

export function ProfileSection({
  profile,
  shops = [],
  isPlatformOwner = false,
  onSelectShop,
  onToggleShopStatus,
  onDeleteShop,
  links,
  appearance,
  onSaveProfile,
  onImageUploaded,
  onUnauthorized,
}: ProfileSectionProps) {
  const { showToast } = useToast();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedProfile = normalizeProfile(profile);
  const [draft, setDraft] = useState<ShopProfile>(() => normalizedProfile);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<
    "avatar" | "cover" | null
  >(null);

  useEffect(() => {
    setDraft(normalizeProfile(profile));
  }, [profile]);

  const isDirty =
    JSON.stringify(draft) !== JSON.stringify(normalizedProfile);

  const updateDraft = (partial: Partial<ShopProfile>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(draft.shopName ?? "").trim()) {
      showToast("Shop name is required", "error");
      return;
    }
    setSaving(true);
    const res = await onSaveProfile(draft);
    setSaving(false);

    if (res.ok) {
      showToast("Shop profile saved to Supabase", "success");
    } else {
      showToast("Failed to save profile", "error", res.error);
    }
  };

  const handleStorageUpload = async (
    file: File | undefined,
    kind: "avatar" | "cover"
  ) => {
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      showToast(
        "Unsupported image format",
        "error",
        "Please upload JPG, PNG, WebP, or GIF."
      );
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      showToast(
        "Image too large",
        "error",
        "Maximum allowed image file size is 5 MB."
      );
      return;
    }

    setUploadingField(kind);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);
      formData.append("profileId", profile.id);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        url?: string;
        error?: string;
        unauthorized?: boolean;
      };

      if (response.status === 401 || payload.unauthorized) {
        onUnauthorized();
        return;
      }

      if (!response.ok || !payload.url) {
        showToast(
          "Upload failed",
          "error",
          payload.error || "Could not upload image."
        );
        return;
      }

      const field = kind === "avatar" ? "profileImage" : "coverImage";
      updateDraft({
        [field]: payload.url,
        ...(kind === "cover" ? { showCoverImage: true } : {}),
      });
      onImageUploaded(field, payload.url);
      showToast(
        kind === "avatar"
          ? "Profile picture uploaded to Supabase Storage"
          : "Cover image uploaded to Supabase Storage",
        "success"
      );
    } catch {
      showToast("Network error while uploading image", "error");
    } finally {
      setUploadingField(null);
    }
  };

  const handleStorageDelete = async (kind: "avatar" | "cover") => {
    const field = kind === "avatar" ? "profileImage" : "coverImage";
    const currentUrl = draft[field];
    if (!currentUrl) return;

    setUploadingField(kind);
    try {
      const response = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          kind,
          currentUrl,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        unauthorized?: boolean;
      };

      if (response.status === 401 || payload.unauthorized) {
        onUnauthorized();
        return;
      }

      if (!response.ok) {
        showToast(
          "Could not remove image",
          "error",
          payload.error || "Storage delete failed."
        );
        return;
      }

      updateDraft({ [field]: "" });
      onImageUploaded(field, "");
      showToast("Image removed", "info");
    } catch {
      showToast("Network error while deleting image", "error");
    } finally {
      setUploadingField(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* All Shop Profiles Directory */}
      {shops.length > 0 &&
        onSelectShop &&
        onToggleShopStatus &&
        onDeleteShop && (
          <ShopDirectoryPanel
            shops={shops}
            activeShopId={profile.id}
            isPlatformOwner={isPlatformOwner}
            onSelectShop={onSelectShop}
            onToggleShopStatus={onToggleShopStatus}
            onDeleteShop={onDeleteShop}
            title="All Shop Profiles"
            subtitle="Select any shop to view/edit its profile, turn its public page On/Off, or delete it."
          />
        )}

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_380px]">
        <form onSubmit={handleSave} className="space-y-6">
        {/* Identity Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <Store className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Shop Identity &amp; Branding
                </h2>
                <p className="text-xs text-slate-500">
                  Preview updates live; click Save Profile to publish to
                  PostgreSQL.
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving || !isDirty}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {saving
                  ? "Saving..."
                  : isDirty
                  ? "Save Profile Changes"
                  : "Saved"}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Shop Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={draft.shopName}
                onChange={(e) => updateDraft({ shopName: e.target.value })}
                placeholder="Enter shop name"
                required
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Shop Handle / Username
              </label>
              <input
                type="text"
                value={draft.username}
                onChange={(e) => updateDraft({ username: e.target.value })}
                placeholder="your-shop-slug"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tagline
              </label>
              <input
                type="text"
                value={draft.tagline}
                onChange={(e) => updateDraft({ tagline: e.target.value })}
                placeholder="Shop tagline or headline"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Business Category
              </label>
              <input
                type="text"
                value={draft.category}
                onChange={(e) => updateDraft({ category: e.target.value })}
                placeholder="Retail, Services, Electronics..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Short Shop Description
            </label>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => updateDraft({ description: e.target.value })}
              placeholder="Describe your shop, products, and service..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                Shop Address
              </span>
            </label>
            <textarea
              rows={2}
              value={draft.address}
              onChange={(e) => updateDraft({ address: e.target.value })}
              placeholder="Street address, area, city, state, postal code"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-2.5">
                <BadgeCheck className="h-5 w-5 text-indigo-600" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Verified Badge
                  </p>
                  <p className="text-xs text-slate-500">
                    Show checkmark beside name
                  </p>
                </div>
              </div>
              <Switch
                checked={draft.verifiedBadge}
                onChange={(checked) => updateDraft({ verifiedBadge: checked })}
                label="Toggle verified badge"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-2.5">
                <Globe className="h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Published Publicly
                  </p>
                  <p className="text-xs text-slate-500">
                    Visible on /{draft.username || "shop"}
                  </p>
                </div>
              </div>
              <Switch
                checked={draft.isPublished}
                onChange={(checked) => updateDraft({ isPublished: checked })}
                label="Toggle published status"
              />
            </div>
          </div>
        </section>

        {/* Supabase Storage Media Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <ImageIcon className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Profile Picture &amp; Cover Banner (Supabase Storage)
              </h2>
              <p className="text-xs text-slate-500">
                Upload JPG, PNG, WebP, or GIF up to 5 MB directly to the
                shop-media bucket.
              </p>
            </div>
          </div>

          {/* Profile Picture */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <SafeImage
                src={draft.profileImage}
                alt="Profile preview"
                className="h-full w-full object-cover"
                fallbackText={draft.shopName}
              />
            </div>
            <div className="flex-1 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Profile Picture URL
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={draft.profileImage}
                  disabled={!isPlatformOwner}
                  onChange={(e) =>
                    updateDraft({ profileImage: e.target.value })
                  }
                  placeholder={
                    isPlatformOwner
                      ? "https://... or upload an image"
                      : "Managed by platform owner"
                  }
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {isPlatformOwner && (
                  <>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        void handleStorageUpload(f, "avatar");
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingField !== null}
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {uploadingField === "avatar" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingField === "avatar" ? "Uploading..." : "Upload"}
                      </span>
                    </button>
                    {draft.profileImage && (
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => void handleStorageDelete("avatar")}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-100 disabled:opacity-50 transition-colors cursor-pointer"
                        title="Delete image"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
              {(draft.profileImage ?? "").trim() &&
                !isSafeImageSource(draft.profileImage) && (
                  <p className="text-xs text-amber-600">
                    Enter a valid http(s) image URL or upload an image file.
                  </p>
                )}
            </div>
          </div>

          {/* Cover Image */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Show Cover Banner
                </p>
                <p className="text-xs text-slate-500">
                  Header backdrop behind the profile avatar
                </p>
              </div>
              {isPlatformOwner && (
                <Switch
                  checked={draft.showCoverImage}
                  onChange={(checked) => updateDraft({ showCoverImage: checked })}
                  label="Toggle cover image"
                />
              )}
            </div>

            {draft.showCoverImage && (
              <div className="space-y-2.5">
                <div className="aspect-[3/1] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <SafeImage
                    src={draft.coverImage}
                    alt="Cover banner preview"
                    className="h-full w-full object-cover object-center"
                    fallbackText={draft.shopName}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={draft.coverImage}
                    disabled={!isPlatformOwner}
                    onChange={(e) =>
                      updateDraft({ coverImage: e.target.value })
                    }
                    placeholder={
                      isPlatformOwner
                        ? "https://... or upload cover image"
                        : "Managed by platform owner"
                    }
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {isPlatformOwner && (
                    <>
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          void handleStorageUpload(f, "cover");
                        }}
                      />
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => coverInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {uploadingField === "cover" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {uploadingField === "cover"
                            ? "Uploading..."
                            : "Upload"}
                        </span>
                      </button>
                      {draft.coverImage && (
                        <button
                          type="button"
                          disabled={uploadingField !== null}
                          onClick={() => void handleStorageDelete("cover")}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-100 disabled:opacity-50 transition-colors cursor-pointer"
                          title="Delete cover image"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Contact & Social Details */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Contact &amp; Business Details
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-indigo-600" />
                  Phone Number
                </span>
              </label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => updateDraft({ phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                WhatsApp Number
              </label>
              <input
                type="text"
                value={draft.whatsappNumber}
                onChange={(e) =>
                  updateDraft({ whatsappNumber: e.target.value })
                }
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Instagram className="h-3.5 w-3.5 text-indigo-600" />
                  Instagram Username
                </span>
              </label>
              <input
                type="text"
                value={draft.instagramUsername}
                onChange={(e) =>
                  updateDraft({ instagramUsername: e.target.value })
                }
                placeholder="yourshop"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-indigo-600" />
                  Business Email
                </span>
              </label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => updateDraft({ email: e.target.value })}
                placeholder="contact@yourbusiness.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-indigo-600" />
                Business Hours
              </span>
            </label>
            <input
              type="text"
              value={draft.businessHours}
              onChange={(e) => updateDraft({ businessHours: e.target.value })}
              placeholder="Mon – Sun: 10:00 AM – 9:30 PM"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving || !isDirty}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                {saving
                  ? "Saving Profile..."
                  : isDirty
                  ? "Save Profile Changes"
                  : "All Changes Saved"}
              </span>
            </button>
          </div>
        </section>
      </form>

      {/* Live Preview Column */}
      <div className="xl:sticky xl:top-6 self-start">
        <LivePhonePreview
          profile={draft}
          links={links}
          appearance={appearance}
        />
      </div>
      </div>
    </div>
  );
}
