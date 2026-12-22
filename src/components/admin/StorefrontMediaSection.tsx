"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  AppearanceSettings,
  LinkItem,
  ShopProfile,
  StorefrontConfig,
  StorefrontHighlight,
} from "@/types";
import {
  createEmptyStorefrontConfig,
  resolveCategoryTheme,
} from "@/lib/shop-categories";
import { useToast } from "@/context/ToastContext";
import { Switch } from "@/components/ui/Switch";
import { LivePhonePreview } from "./LivePhonePreview";

interface StorefrontMediaSectionProps {
  profile: ShopProfile;
  links: LinkItem[];
  appearance: AppearanceSettings;
  isPlatformOwner: boolean;
  onSaveStorefrontConfig: (
    config: StorefrontConfig
  ) => Promise<{ ok: boolean; error?: string }>;
  onUnauthorized: () => void;
}

export function StorefrontMediaSection({
  profile,
  links,
  appearance,
  isPlatformOwner,
  onSaveStorefrontConfig,
  onUnauthorized,
}: StorefrontMediaSectionProps) {
  const { showToast } = useToast();

  const [config, setConfig] = useState<StorefrontConfig>(
    () => appearance.storefrontConfig ?? createEmptyStorefrontConfig()
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [newHighlightTitle, setNewHighlightTitle] = useState("");
  const [newHighlightDesc, setNewHighlightDesc] = useState("");
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupInfo, setCleanupInfo] = useState<{
    pendingCount: number;
    orphanCount: number;
  } | null>(null);

  const heroInputRef = useRef<HTMLInputElement>(null);
  const promoInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const { preset, colors } = resolveCategoryTheme(profile, config);

  useEffect(() => {
    setConfig(appearance.storefrontConfig ?? createEmptyStorefrontConfig());
  }, [profile.id, appearance.storefrontConfig]);

  if (!isPlatformOwner) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-bold text-slate-900">
          Platform Administrator Only
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Only OTOSolutions platform administrators can upload, reorder, or
          delete storefront gallery and promotional images.
        </p>
      </div>
    );
  }

  const uploadToBucket = async (
    file: File,
    kind: "gallery" | "promo"
  ): Promise<string | null> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("kind", kind);
    formData.append("profileId", profile.id);

    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const data = (await res.json()) as {
      url?: string;
      error?: string;
      unauthorized?: boolean;
    };
    if (!res.ok || !data.url) {
      if (res.status === 401 || data.unauthorized) onUnauthorized();
      showToast("Upload failed", "error", data.error ?? "Upload failed.");
      return null;
    }
    return data.url;
  };

  const deleteFromBucket = async (
    url: string,
    kind: "gallery" | "promo",
    excludeSlot?:
      | { kind: "hero"; id: string }
      | { kind: "gallery"; sectionId: string; itemId: string }
      | { kind: "promo" }
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          kind,
          currentUrl: url,
          excludeSlot,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        unauthorized?: boolean;
      };
      if (!res.ok) {
        if (res.status === 401 || data.unauthorized) onUnauthorized();
        showToast(
          "Storage deletion failed",
          "error",
          data.error ?? "Image kept in metadata for safe retry."
        );
        return false;
      }
      return true;
    } catch (err) {
      showToast(
        "Storage deletion failed",
        "error",
        err instanceof Error ? err.message : "Network error."
      );
      return false;
    }
  };

  const handleInspectCleanup = async () => {
    setCleanupLoading(true);
    try {
      const res = await fetch(
        `/api/media/cleanup?profileId=${encodeURIComponent(profile.id)}`
      );
      const data = (await res.json()) as {
        pending?: unknown[];
        orphanedPaths?: string[];
        error?: string;
      };
      if (!res.ok) {
        showToast("Inspection failed", "error", data.error ?? "Failed.");
        return;
      }
      setCleanupInfo({
        pendingCount: (data.pending ?? []).length,
        orphanCount: (data.orphanedPaths ?? []).length,
      });
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleRunCleanup = async (includeOrphans: boolean) => {
    setCleanupLoading(true);
    try {
      const res = await fetch("/api/media/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: profile.id, includeOrphans }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        deletedCount?: number;
        failed?: Array<{ path: string; error: string }>;
        error?: string;
      };
      if (!res.ok) {
        showToast("Cleanup failed", "error", data.error ?? "Cleanup failed.");
        return;
      }
      showToast(
        "Storage cleanup complete",
        "success",
        `Deleted ${data.deletedCount ?? 0} unreferenced file(s).`
      );
      await handleInspectCleanup();
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await onSaveStorefrontConfig(config);
    setSaving(false);
    if (res.ok) {
      showToast("Storefront saved", "success");
    } else {
      showToast("Failed to save storefront", "error", res.error);
    }
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const url = await uploadToBucket(file, "gallery");
    setUploading(false);
    if (url) {
      setConfig((prev) => ({
        ...prev,
        heroBanners: [
          ...prev.heroBanners,
          {
            id: `hero-${Date.now()}`,
            url,
            title: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
            visible: true,
            order: prev.heroBanners.length,
          },
        ],
      }));
      showToast("Hero banner added (click Save Storefront to publish)", "info");
    }
  };

  const handleGalleryUpload = async (
    sectionId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const url = await uploadToBucket(file, "gallery");
    setUploading(false);
    if (url) {
      setConfig((prev) => ({
        ...prev,
        gallerySections: prev.gallerySections.map((sec) =>
          sec.id === sectionId
            ? {
                ...sec,
                items: [
                  ...sec.items,
                  {
                    id: `item-${Date.now()}`,
                    url,
                    title: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
                    caption: "",
                    visible: true,
                    order: sec.items.length,
                  },
                ],
              }
            : sec
        ),
      }));
      showToast("Image added to gallery", "info");
    }
  };

  const handlePromoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const url = await uploadToBucket(file, "promo");
    setUploading(false);
    if (url) {
      setConfig((prev) => ({
        ...prev,
        promoBanner: { ...prev.promoBanner, enabled: true, imageUrl: url },
      }));
      showToast("Promotional image uploaded", "info");
    }
  };

  const addGallerySection = (titleToUse?: string) => {
    const title = (titleToUse ?? newSectionTitle).trim();
    if (!title) return;
    setConfig((prev) => ({
      ...prev,
      gallerySections: [
        ...prev.gallerySections,
        {
          id: `sec-${Date.now()}`,
          title: title.slice(0, 80),
          visible: true,
          order: prev.gallerySections.length,
          items: [],
        },
      ],
    }));
    if (!titleToUse) setNewSectionTitle("");
  };

  const moveItem = <T extends { order: number }>(
    list: T[],
    idx: number,
    delta: -1 | 1
  ): T[] => {
    const target = idx + delta;
    if (target < 0 || target >= list.length) return list;
    const copy = [...list];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    return copy.map((item, i) => ({ ...item, order: i }));
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {/* Save Header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Storefront Gallery &amp; Design — {profile.shopName}
            </h2>
            <p className="text-xs text-slate-500">
              Detected Category Theme: <strong>{preset.label}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void handleSave()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? "Saving..." : "Save Storefront"}</span>
          </button>
        </div>

        {/* 1. Hero Banner Carousel */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Hero Banner Carousel (Optional Multi-Image)
              </h3>
            </div>
            <input
              ref={heroInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleHeroUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => heroInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Add Banner</span>
            </button>
          </div>

          {config.heroBanners.length === 0 ? (
            <p className="text-xs text-slate-500">
              No carousel banners added. The shop&apos;s primary Cover Image from
              Shop Profile will be used automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {config.heroBanners.map((b, idx) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.url}
                    alt={b.title}
                    className="h-12 w-20 rounded-lg object-cover bg-slate-100 shrink-0"
                  />
                  <input
                    type="text"
                    value={b.title}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        heroBanners: p.heroBanners.map((x) =>
                          x.id === b.id ? { ...x, title: e.target.value } : x
                        ),
                      }))
                    }
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    placeholder="Banner alt title"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        heroBanners: moveItem(p.heroBanners, idx, -1),
                      }))
                    }
                    className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        heroBanners: moveItem(p.heroBanners, idx, 1),
                      }))
                    }
                    className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        heroBanners: p.heroBanners.map((x) =>
                          x.id === b.id ? { ...x, visible: !x.visible } : x
                        ),
                      }))
                    }
                    className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    {b.visible ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await deleteFromBucket(b.url, "gallery", {
                        kind: "hero",
                        id: b.id,
                      });
                      if (!ok) return;
                      const updated: StorefrontConfig = {
                        ...config,
                        heroBanners: config.heroBanners.filter(
                          (x) => x.id !== b.id
                        ),
                      };
                      setConfig(updated);
                      await onSaveStorefrontConfig(updated);
                      showToast("Banner deleted", "info");
                    }}
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Category-Specific Product / Service Gallery */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Product &amp; Service Gallery Sections
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {preset.suggestedSections.map((title) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => addGallerySection(title)}
                  className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  + {title}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              placeholder="Custom section title (e.g., Watches, Hair Styling, Drinks)"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => addGallerySection()}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Section</span>
            </button>
          </div>

          {config.gallerySections.map((sec, sIdx) => (
            <div
              key={sec.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={sec.title}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      gallerySections: p.gallerySections.map((x) =>
                        x.id === sec.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                />
                <div className="flex items-center gap-1.5">
                  <input
                    ref={(el) => {
                      galleryInputRefs.current[sec.id] = el;
                    }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => void handleGalleryUpload(sec.id, e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => galleryInputRefs.current[sec.id]?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        gallerySections: moveItem(p.gallerySections, sIdx, -1),
                      }))
                    }
                    className="p-1 text-slate-500 hover:bg-white rounded cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        gallerySections: moveItem(p.gallerySections, sIdx, 1),
                      }))
                    }
                    className="p-1 text-slate-500 hover:bg-white rounded cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Switch
                    checked={sec.visible}
                    onChange={(checked) =>
                      setConfig((p) => ({
                        ...p,
                        gallerySections: p.gallerySections.map((x) =>
                          x.id === sec.id ? { ...x, visible: checked } : x
                        ),
                      }))
                    }
                    label={`Toggle ${sec.title}`}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      for (const it of sec.items) {
                        const ok = await deleteFromBucket(it.url, "gallery", {
                          kind: "gallery",
                          sectionId: sec.id,
                          itemId: it.id,
                        });
                        if (!ok) return;
                      }
                      const updated: StorefrontConfig = {
                        ...config,
                        gallerySections: config.gallerySections.filter(
                          (x) => x.id !== sec.id
                        ),
                      };
                      setConfig(updated);
                      await onSaveStorefrontConfig(updated);
                      showToast("Section and images deleted", "info");
                    }}
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {sec.items.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {sec.items.map((item, iIdx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt={item.title}
                        className="h-12 w-14 rounded object-cover bg-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            setConfig((p) => ({
                              ...p,
                              gallerySections: p.gallerySections.map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      items: s.items.map((it) =>
                                        it.id === item.id
                                          ? { ...it, title: e.target.value }
                                          : it
                                      ),
                                    }
                                  : s
                              ),
                            }))
                          }
                          placeholder="Item title"
                          className="w-full rounded border border-slate-200 px-2 py-0.5 text-xs"
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setConfig((p) => ({
                                ...p,
                                gallerySections: p.gallerySections.map((s) =>
                                  s.id === sec.id
                                    ? { ...s, items: moveItem(s.items, iIdx, -1) }
                                    : s
                                ),
                              }))
                            }
                            className="p-0.5 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfig((p) => ({
                                ...p,
                                gallerySections: p.gallerySections.map((s) =>
                                  s.id === sec.id
                                    ? { ...s, items: moveItem(s.items, iIdx, 1) }
                                    : s
                                ),
                              }))
                            }
                            className="p-0.5 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await deleteFromBucket(
                                item.url,
                                "gallery",
                                {
                                  kind: "gallery",
                                  sectionId: sec.id,
                                  itemId: item.id,
                                }
                              );
                              if (!ok) return;
                              const updated: StorefrontConfig = {
                                ...config,
                                gallerySections: config.gallerySections.map(
                                  (s) =>
                                    s.id === sec.id
                                      ? {
                                          ...s,
                                          items: s.items.filter(
                                            (it) => it.id !== item.id
                                          ),
                                        }
                                      : s
                                ),
                              };
                              setConfig(updated);
                              await onSaveStorefrontConfig(updated);
                              showToast("Gallery image deleted", "info");
                            }}
                            className="p-0.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer ml-auto"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 3. Why Choose Us Highlights (Up to 4) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Why Choose Us (Max 4 Highlights)
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig((p) => ({
                  ...p,
                  highlights: preset.suggestedHighlights.map((h, i) => ({
                    id: `hl-${Date.now()}-${i}`,
                    title: h.title,
                    description: h.description,
                    icon: "sparkles" as StorefrontHighlight["icon"],
                  })),
                }))
              }
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              Load {preset.label} Suggestions
            </button>
          </div>

          {config.highlights.length < 4 && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
              <input
                type="text"
                value={newHighlightTitle}
                onChange={(e) => setNewHighlightTitle(e.target.value)}
                placeholder="Highlight title"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newHighlightDesc}
                onChange={(e) => setNewHighlightDesc(e.target.value)}
                placeholder="Short description"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newHighlightTitle.trim()) return;
                  setConfig((p) => ({
                    ...p,
                    highlights: [
                      ...p.highlights,
                      {
                        id: `hl-${Date.now()}`,
                        title: newHighlightTitle.trim().slice(0, 60),
                        description: newHighlightDesc.trim().slice(0, 140),
                        icon: "sparkles",
                      },
                    ],
                  }));
                  setNewHighlightTitle("");
                  setNewHighlightDesc("");
                }}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Add
              </button>
            </div>
          )}

          {config.highlights.map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-800 truncate">{h.title}</p>
                {h.description && (
                  <p className="text-slate-500 truncate">{h.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setConfig((p) => ({
                    ...p,
                    highlights: p.highlights.filter((x) => x.id !== h.id),
                  }))
                }
                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* 4. Promotional CTA Banner + Brand Colors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Promotional Banner
                </h3>
              </div>
              <Switch
                checked={config.promoBanner.enabled}
                onChange={(checked) =>
                  setConfig((p) => ({
                    ...p,
                    promoBanner: { ...p.promoBanner, enabled: checked },
                  }))
                }
                label="Toggle promo banner"
              />
            </div>

            <input
              ref={promoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handlePromoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => promoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {config.promoBanner.imageUrl
                  ? "Replace Promo Image"
                  : "Upload Promo Image"}
              </span>
            </button>

            <input
              type="text"
              value={config.promoBanner.headline}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoBanner: { ...p.promoBanner, headline: e.target.value },
                }))
              }
              placeholder={preset.defaultPromoHeadline}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={config.promoBanner.ctaLabel}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoBanner: { ...p.promoBanner, ctaLabel: e.target.value },
                }))
              }
              placeholder={`Button label (e.g., ${preset.defaultPromoCta})`}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="url"
              value={config.promoBanner.ctaUrl}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  promoBanner: { ...p.promoBanner, ctaUrl: e.target.value },
                }))
              }
              placeholder="Destination URL (https://... or tel:...)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Brand Colours
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setConfig((p) => ({ ...p, brandColors: {} }))
                }
                className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Use Auto Category Theme
              </button>
            </div>

            {(
              [
                ["primary", "Primary"],
                ["secondary", "Secondary"],
                ["background", "Background"],
                ["accent", "Accent"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <span>{label}</span>
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      brandColors: { ...p.brandColors, [key]: e.target.value },
                    }))
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* 5. Safe Storage Cleanup & Pending Deletions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Storage Cleanup &amp; Orphan Check
            </h3>
            <p className="text-xs text-slate-500">
              {cleanupInfo
                ? `Pending retries: ${cleanupInfo.pendingCount} · Unreferenced orphaned files: ${cleanupInfo.orphanCount}`
                : "Scan this shop's storage folder for failed deletions or unreferenced files."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={cleanupLoading}
              onClick={() => void handleInspectCleanup()}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              Scan Files
            </button>
            <button
              type="button"
              disabled={cleanupLoading}
              onClick={() => void handleRunCleanup(true)}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              Clean Unreferenced
            </button>
          </div>
        </div>
      </div>

      {/* Live Preview */}
      <div className="xl:sticky xl:top-6 self-start">
        <LivePhonePreview
          profile={profile}
          links={links}
          appearance={{ ...appearance, storefrontConfig: config }}
        />
      </div>
    </div>
  );
}
