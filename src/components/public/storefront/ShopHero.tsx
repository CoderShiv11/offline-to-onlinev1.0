"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Store } from "lucide-react";
import { ShopProfile, StorefrontImageItem } from "@/types";
import { isSafeImageSource } from "@/lib/url";

interface ShopHeroProps {
  profile: ShopProfile;
  heroBanners: StorefrontImageItem[];
  primaryColor: string;
  accentColor: string;
  isPreview?: boolean;
}

export function ShopHero({
  profile,
  heroBanners,
  primaryColor,
  accentColor,
  isPreview = false,
}: ShopHeroProps) {
  const visibleBanners = heroBanners
    .filter((b) => b.visible && isSafeImageSource(b.url))
    .sort((a, b) => a.order - b.order);

  const slides: Array<{ id: string; url: string; alt: string }> =
    visibleBanners.length > 0
      ? visibleBanners.map((b) => ({
          id: b.id,
          url: b.url,
          alt: b.title || `${profile.shopName || "Shop"} banner`,
        }))
      : profile.showCoverImage && isSafeImageSource(profile.coverImage)
      ? [
          {
            id: "profile-cover",
            url: profile.coverImage,
            alt: `${profile.shopName || "Shop"} cover banner`,
          },
        ]
      : [];

  const [index, setIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [portraitIds, setPortraitIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setIndex(0);
  }, [slides.length]);

  const activeSlide = slides[index] ?? null;
  const hasMultiple = slides.length > 1;
  const showFallback = !activeSlide || failedIds[activeSlide.id];

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <section aria-label="Shop hero cover" className="relative w-full">
      <div
        className={`relative w-full overflow-hidden ${
          isPreview
            ? "aspect-[16/9] min-h-[170px] max-h-[220px]"
            : "aspect-[16/9] min-h-[200px] max-h-[420px]"
        }`}
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, #1F2937 100%)`,
        }}
      >
        {showFallback ? (
          <div className="relative flex h-full w-full flex-col items-center justify-center px-6 text-center text-white/90">
            <div
              className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-sm"
              style={{ color: accentColor }}
            >
              <Store className="h-6 w-6" />
            </div>
            <p className="text-sm sm:text-base font-bold tracking-tight">
              {profile.shopName || "Welcome"}
            </p>
            {profile.category?.trim() && (
              <p className="mt-0.5 text-xs text-white/75">
                {profile.category.trim()}
              </p>
            )}
          </div>
        ) : (
          <>
            {portraitIds[activeSlide.id] && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeSlide.url}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover scale-125 blur-2xl opacity-75 pointer-events-none select-none"
                />
                <div className="absolute inset-0 bg-black/20" />
              </>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={activeSlide.id}
              src={activeSlide.url}
              alt={activeSlide.alt}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  img.naturalWidth > 0 &&
                  img.naturalHeight > 0 &&
                  img.naturalWidth / img.naturalHeight < 1.25
                ) {
                  setPortraitIds((p) => ({ ...p, [activeSlide.id]: true }));
                }
              }}
              onError={() =>
                setFailedIds((p) => ({ ...p, [activeSlide.id]: true }))
              }
              className={`relative z-[1] h-full w-full transition-opacity duration-300 ${
                portraitIds[activeSlide.id]
                  ? "object-contain p-2 sm:p-4"
                  : "object-cover object-center"
              }`}
            />

            {/* Subtle bottom gradient for clean logo overlap */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-20 bg-gradient-to-t from-black/40 to-transparent"
            />
          </>
        )}

        {/* Carousel Prev/Next & Dots when multiple banners exist */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-10 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-10 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition-colors cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-3 right-4 z-10 flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 backdrop-blur-sm">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Banner ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === index ? "w-5 bg-white" : "w-1.5 bg-white/55"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
