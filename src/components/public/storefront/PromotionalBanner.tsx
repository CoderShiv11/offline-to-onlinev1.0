"use client";

import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { StorefrontPromoBanner } from "@/types";
import {
  getSafeExternalHref,
  isHttpProtocol,
  isSafeImageSource,
  validateLinkUrl,
} from "@/lib/url";

interface PromotionalBannerProps {
  promo: StorefrontPromoBanner;
  primaryColor: string;
  accentColor: string;
}

export function PromotionalBanner({
  promo,
  primaryColor,
  accentColor,
}: PromotionalBannerProps) {
  const [imgError, setImgError] = useState(false);

  if (!promo.enabled || (!promo.headline && !promo.imageUrl)) {
    return null;
  }

  const hasImage = isSafeImageSource(promo.imageUrl) && !imgError;
  const hasValidCta =
    Boolean(promo.ctaLabel?.trim()) && validateLinkUrl(promo.ctaUrl).valid;
  const safeHref = hasValidCta ? getSafeExternalHref(promo.ctaUrl) : "#";
  const external = isHttpProtocol(safeHref);

  return (
    <section aria-label="Promotional banner" className="px-4 sm:px-8 py-4">
      <div
        className="relative overflow-hidden rounded-3xl shadow-md"
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, #1F2937 100%)`,
        }}
      >
        {hasImage && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={promo.imageUrl}
              alt={promo.headline || "Promotional banner"}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/55 to-black/35" />
          </>
        )}

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-8 sm:px-10 sm:py-10 text-white">
          <div className="max-w-xl space-y-1.5">
            {promo.headline && (
              <h2 className="font-jakarta text-xl sm:text-2xl font-extrabold tracking-tight">
                {promo.headline}
              </h2>
            )}
            {promo.subheadline && (
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {promo.subheadline}
              </p>
            )}
          </div>

          {hasValidCta && (
            <a
              href={safeHref}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-slate-900 shadow-md transition-transform hover:-translate-y-0.5"
              style={{ backgroundColor: accentColor }}
            >
              <span>{promo.ctaLabel}</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
