"use client";

import React from "react";
import { BadgeCheck } from "lucide-react";
import { AppearanceSettings, ShopProfile } from "@/types";
import { PLATFORM_BRANDING } from "@/lib/branding";
import { SafeImage } from "@/components/ui/SafeImage";

interface ShopProfileHeaderProps {
  profile: ShopProfile;
  appearance: AppearanceSettings;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  isPreview?: boolean;
}

export function ShopProfileHeader({
  profile,
  appearance,
  primaryColor,
  accentColor,
  surfaceColor,
  textColor,
  mutedColor,
  isPreview = false,
}: ShopProfileHeaderProps) {
  const shapeClass =
    appearance.profileShape === "circle"
      ? "rounded-full"
      : appearance.profileShape === "square"
      ? "rounded-xl"
      : "rounded-2xl";

  return (
    <header
      className="relative z-10 px-4 sm:px-8 pb-6"
      style={{ color: textColor }}
    >
      <div
        className={`flex flex-col items-center text-center ${
          isPreview ? "" : "sm:flex-row sm:items-end sm:text-left sm:gap-6"
        }`}
      >
        {/* Overlapping Shop Logo */}
        <div
          className={`relative -mt-12 sm:-mt-16 h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden shadow-lg ring-4 ring-white ${shapeClass}`}
          style={{ backgroundColor: surfaceColor }}
        >
          <SafeImage
            src={profile.profileImage || PLATFORM_BRANDING.defaultShopImagePath}
            alt={`${profile.shopName || "Shop"} logo`}
            className="h-full w-full object-cover"
            fallbackText={profile.shopName || "OS"}
          />
        </div>

        {/* Name, Category & Description */}
        <div className="mt-3 sm:mt-0 sm:pt-3 min-w-0 flex-1 space-y-1.5">
          <div
            className={`flex flex-wrap items-center justify-center gap-2 ${
              isPreview ? "" : "sm:justify-start"
            }`}
          >
            <h1 className="font-jakarta text-2xl sm:text-3xl font-extrabold tracking-tight break-words">
              {profile.shopName || "Untitled Shop"}
            </h1>
            {profile.verifiedBadge && (
              <BadgeCheck
                className="h-5 w-5 shrink-0"
                style={{ color: primaryColor }}
                aria-label="Verified Business"
              />
            )}
          </div>

          <div
            className={`flex flex-wrap items-center justify-center gap-2 ${
              isPreview ? "" : "sm:justify-start"
            }`}
          >
            {profile.category?.trim() && (
              <span
                className="inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: `${accentColor}1E`,
                  color: primaryColor,
                }}
              >
                {profile.category.trim()}
              </span>
            )}
            {profile.tagline?.trim() && (
              <span className="text-xs sm:text-sm font-medium" style={{ color: mutedColor }}>
                {profile.tagline.trim()}
              </span>
            )}
          </div>
        </div>
      </div>

      {profile.description?.trim() && (
        <p
          className={`mt-4 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line ${
            isPreview ? "text-center" : "text-center sm:text-left"
          }`}
          style={{ color: mutedColor }}
        >
          {profile.description.trim()}
        </p>
      )}
    </header>
  );
}
