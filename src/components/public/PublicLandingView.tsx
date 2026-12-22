"use client";

import React from "react";
import { AppearanceSettings, LinkItem, ShopProfile } from "@/types";
import { getFontFamilyClass } from "@/lib/themes";
import {
  createEmptyStorefrontConfig,
  resolveCategoryTheme,
} from "@/lib/shop-categories";
import { validateLinkUrl } from "@/lib/url";
import { ShopHero } from "./storefront/ShopHero";
import { ShopProfileHeader } from "./storefront/ShopProfileHeader";
import { BusinessInfo } from "./storefront/BusinessInfo";
import { SocialLinks } from "./storefront/SocialLinks";
import { CategoryGallery } from "./storefront/CategoryGallery";
import { WhyChooseUs } from "./storefront/WhyChooseUs";
import { PromotionalBanner } from "./storefront/PromotionalBanner";
import { ShopFooter } from "./storefront/ShopFooter";

interface PublicLandingViewProps {
  profile: ShopProfile;
  links: LinkItem[];
  appearance: AppearanceSettings;
  onLinkClick?: (linkId: string) => void;
  isPreview?: boolean;
}

export function PublicLandingView({
  profile,
  links,
  appearance,
  onLinkClick,
  isPreview = false,
}: PublicLandingViewProps) {
  const activeLinks = links
    .filter((link) => link.enabled && validateLinkUrl(link.url).valid)
    .sort((a, b) => a.order - b.order);

  const config = appearance.storefrontConfig ?? createEmptyStorefrontConfig();
  const { colors } = resolveCategoryTheme(profile, config);
  const fontClass = getFontFamilyClass(appearance.fontStyle);

  return (
    <div
      className={`relative w-full overflow-x-hidden ${
        isPreview
          ? "min-h-full p-2"
          : "min-h-screen py-4 px-2.5 sm:py-8 sm:px-6"
      } ${fontClass} antialiased flex flex-col items-center`}
      style={{
        backgroundColor: colors.background,
        color: colors.text,
      }}
    >
      {/* Universal Framed Storefront Container */}
      <article
        className={`w-full mx-auto overflow-hidden border border-black/10 shadow-xl shadow-black/5 ${
          isPreview ? "max-w-md rounded-2xl min-h-full" : "max-w-5xl rounded-3xl"
        }`}
        style={{ backgroundColor: colors.background }}
      >
        {/* SECTION 1 – LARGE HERO COVER */}
        <ShopHero
          profile={profile}
          heroBanners={config.heroBanners}
          primaryColor={colors.primary}
          accentColor={colors.accent}
          isPreview={isPreview}
        />

        {/* SECTION 2 – SHOP PROFILE (Overlapping bottom of cover) */}
        <ShopProfileHeader
          profile={profile}
          appearance={appearance}
          primaryColor={colors.primary}
          accentColor={colors.accent}
          surfaceColor={colors.surface}
          textColor={colors.text}
          mutedColor={colors.muted}
          isPreview={isPreview}
        />

        {/* SECTION 3 – BUSINESS INFORMATION */}
        <BusinessInfo
          profile={profile}
          links={activeLinks}
          primaryColor={colors.primary}
          surfaceColor={colors.surface}
          textColor={colors.text}
          mutedColor={colors.muted}
          onLinkClick={onLinkClick}
          isPreview={isPreview}
        />

        {/* SECTION 4 – SOCIAL AND IMPORTANT LINKS */}
        <SocialLinks
          profile={profile}
          links={activeLinks}
          primaryColor={colors.primary}
          accentColor={colors.accent}
          surfaceColor={colors.surface}
          textColor={colors.text}
          onLinkClick={onLinkClick}
        />

        {/* SECTION 5 – CATEGORY-SPECIFIC PRODUCT / SERVICE GALLERY */}
        <CategoryGallery
          sections={config.gallerySections}
          surfaceColor={colors.surface}
          textColor={colors.text}
          mutedColor={colors.muted}
          isPreview={isPreview}
        />

        {/* SECTION 6 – WHY CHOOSE US */}
        <WhyChooseUs
          highlights={config.highlights}
          primaryColor={colors.primary}
          accentColor={colors.accent}
          surfaceColor={colors.surface}
          textColor={colors.text}
          mutedColor={colors.muted}
          isPreview={isPreview}
        />

        {/* SECTION 7 – PROMOTIONAL CTA BANNER */}
        <PromotionalBanner
          promo={config.promoBanner}
          primaryColor={colors.primary}
          accentColor={colors.accent}
        />

        {/* SECTION 8 – FOOTER */}
        <ShopFooter
          profile={profile}
          links={activeLinks}
          mutedColor={colors.muted}
          textColor={colors.text}
          onLinkClick={onLinkClick}
        />
      </article>
    </div>
  );
}
