"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { StorefrontGallerySection, StorefrontImageItem } from "@/types";
import { isSafeImageSource } from "@/lib/url";

interface CategoryGalleryProps {
  sections: StorefrontGallerySection[];
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  isPreview?: boolean;
}

export function CategoryGallery({
  sections,
  surfaceColor,
  textColor,
  mutedColor,
  isPreview = false,
}: CategoryGalleryProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{
    items: StorefrontImageItem[];
    index: number;
  } | null>(null);

  const visibleSections = sections
    .filter((s) => s.visible)
    .map((s) => ({
      ...s,
      items: s.items
        .filter((i) => i.visible && isSafeImageSource(i.url) && !failedUrls[i.id])
        .sort((a, b) => a.order - b.order),
    }))
    .filter((s) => s.items.length > 0)
    .sort((a, b) => a.order - b.order);

  if (visibleSections.length === 0) return null;

  const activeLightboxItem = lightbox ? lightbox.items[lightbox.index] : null;

  return (
    <>
      <section aria-label="Product and service gallery" className="px-4 sm:px-8 py-4 space-y-7">
        {visibleSections.map((section) => (
          <div key={section.id} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2
                className="font-jakarta text-lg sm:text-xl font-bold tracking-tight"
                style={{ color: textColor }}
              >
                {section.title}
              </h2>
              <span className="text-xs font-medium" style={{ color: mutedColor }}>
                {section.items.length}{" "}
                {section.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div
              className={`grid gap-3 sm:gap-4 ${
                isPreview
                  ? "grid-cols-2"
                  : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
              }`}
            >
              {section.items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setLightbox({ items: section.items, index: idx })
                  }
                  className="group relative overflow-hidden rounded-2xl border border-black/10 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
                  style={{ backgroundColor: surfaceColor }}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt={item.title || section.title}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedUrls((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                      <Expand className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  {(item.title || item.caption) && (
                    <div className="p-2.5 sm:p-3">
                      {item.title && (
                        <p
                          className="truncate text-xs sm:text-sm font-semibold"
                          style={{ color: textColor }}
                        >
                          {item.title}
                        </p>
                      )}
                      {item.caption && (
                        <p
                          className="mt-0.5 truncate text-[11px]"
                          style={{ color: mutedColor }}
                        >
                          {item.caption}
                        </p>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Full-Screen Lightbox Preview */}
      {lightbox && activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title || "Image preview"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close preview"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {lightbox.items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index:
                            (prev.index - 1 + prev.items.length) %
                            prev.items.length,
                        }
                      : null
                  );
                }}
                aria-label="Previous image"
                className="absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index + 1) % prev.items.length,
                        }
                      : null
                  );
                }}
                aria-label="Next image"
                className="absolute right-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className="max-h-[85vh] max-w-3xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeLightboxItem.url}
              alt={activeLightboxItem.title || "Gallery preview"}
              className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
            />
            {(activeLightboxItem.title || activeLightboxItem.caption) && (
              <div className="text-center text-white">
                {activeLightboxItem.title && (
                  <p className="text-sm font-bold">{activeLightboxItem.title}</p>
                )}
                {activeLightboxItem.caption && (
                  <p className="text-xs text-white/75">
                    {activeLightboxItem.caption}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
