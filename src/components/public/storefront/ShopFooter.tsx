"use client";

import React from "react";
import { LinkItem, ShopProfile } from "@/types";
import { PLATFORM_BRANDING } from "@/lib/branding";
import { PlatformIcon } from "@/lib/platforms";
import { getSafeExternalHref, isHttpProtocol } from "@/lib/url";
import { SafeImage } from "@/components/ui/SafeImage";

interface ShopFooterProps {
  profile: ShopProfile;
  links: LinkItem[];
  mutedColor: string;
  textColor: string;
  onLinkClick?: (linkId: string) => void;
}

const SOCIAL_IDS = new Set([
  "instagram",
  "facebook",
  "whatsapp",
  "youtube",
  "twitter",
  "linkedin",
  "telegram",
]);

export function ShopFooter({
  profile,
  links,
  mutedColor,
  textColor,
  onLinkClick,
}: ShopFooterProps) {
  const socialLinks = links.filter((l) => SOCIAL_IDS.has(l.platform));

  return (
    <footer className="px-4 sm:px-8 pt-6 pb-8 border-t border-black/10 space-y-4">
      {socialLinks.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {socialLinks.map((link) => {
            const href = getSafeExternalHref(link.url);
            const external = isHttpProtocol(href);
            return (
              <a
                key={link.id}
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                onClick={() => onLinkClick?.(link.id)}
                aria-label={link.title}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 bg-white/80 hover:bg-white transition-colors"
                style={{ color: textColor }}
              >
                <PlatformIcon platform={link.platform} className="h-4 w-4" />
              </a>
            );
          })}
        </div>
      )}

      <div
        className="flex flex-col sm:flex-row items-center justify-between gap-2 text-center text-xs"
        style={{ color: mutedColor }}
      >
        <p>
          © {new Date().getFullYear()} {profile.shopName || "Shop"}. All rights
          reserved.
        </p>

        <a
          href={PLATFORM_BRANDING.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold hover:underline"
          style={{ color: textColor }}
        >
          <span className="h-4 w-4 overflow-hidden rounded border border-black/10 inline-block">
            <SafeImage
              src={PLATFORM_BRANDING.logoPath}
              alt={PLATFORM_BRANDING.name}
              className="h-full w-full object-cover"
              fallbackText="OS"
            />
          </span>
          <span>Powered by {PLATFORM_BRANDING.name}</span>
        </a>
      </div>
    </footer>
  );
}
