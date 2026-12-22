"use client";

import React, { useState } from "react";
import { Check, Instagram, Share2, Star } from "lucide-react";
import { LinkItem, ShopProfile } from "@/types";
import { PlatformIcon, getPlatformMeta } from "@/lib/platforms";
import { getSafeExternalHref, isHttpProtocol } from "@/lib/url";

interface SocialLinksProps {
  profile: ShopProfile;
  links: LinkItem[];
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  onLinkClick?: (linkId: string) => void;
}

export function SocialLinks({
  profile,
  links,
  primaryColor,
  accentColor,
  surfaceColor,
  textColor,
  onLinkClick,
}: SocialLinksProps) {
  const [copied, setCopied] = useState(false);

  const googleReviewsLink = links.find((l) => l.platform === "google-reviews");
  const otherLinks = links.filter(
    (l) => l.platform !== "google-reviews" && l.platform !== "google-maps"
  );

  const hasInstaLink = otherLinks.some((l) => l.platform === "instagram");
  const instaHandle = (profile.instagramUsername ?? "").trim().replace(/^@/, "");

  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined" ? window.location.href : "";
    const shareTitle = profile.shopName || "Shop";
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: profile.tagline || `Visit ${shareTitle}`,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User cancelled share dialog
    }
  };

  return (
    <section aria-label="Social and important links" className="px-4 sm:px-8 py-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Visually Prominent Google Reviews Button */}
        {googleReviewsLink && (
          <a
            href={getSafeExternalHref(googleReviewsLink.url)}
            target={
              isHttpProtocol(getSafeExternalHref(googleReviewsLink.url))
                ? "_blank"
                : undefined
            }
            rel={
              isHttpProtocol(getSafeExternalHref(googleReviewsLink.url))
                ? "noopener noreferrer"
                : undefined
            }
            onClick={() => onLinkClick?.(googleReviewsLink.id)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
            style={{
              backgroundColor: primaryColor,
              boxShadow: `0 4px 12px ${primaryColor}30`,
            }}
          >
            <Star
              className="h-4 w-4 shrink-0"
              style={{ fill: accentColor, color: accentColor }}
            />
            <span>{googleReviewsLink.title || "Google Reviews"}</span>
          </a>
        )}

        {/* Configured Social & Additional Links */}
        {otherLinks.map((link) => {
          const meta = getPlatformMeta(link.platform);
          const href = getSafeExternalHref(link.url);
          const external = isHttpProtocol(href);

          return (
            <a
              key={link.id}
              href={href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              onClick={() => onLinkClick?.(link.id)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              style={{
                backgroundColor: link.customBgColor || surfaceColor,
                color: link.customTextColor || textColor,
              }}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: meta.brandBg,
                  color: meta.brandColor,
                }}
              >
                <PlatformIcon platform={link.platform} className="h-4 w-4" />
              </span>
              <span>{link.title}</span>
            </a>
          );
        })}

        {/* Instagram Profile Handle Fallback if no Instagram link row exists */}
        {!hasInstaLink && instaHandle && (
          <a
            href={`https://instagram.com/${encodeURIComponent(instaHandle)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5"
            style={{ backgroundColor: surfaceColor, color: textColor }}
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "rgba(225, 48, 108, 0.14)",
                color: "#E1306C",
              }}
            >
              <Instagram className="h-4 w-4" />
            </span>
            <span>@{instaHandle}</span>
          </a>
        )}

        {/* Share Shop Button */}
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-3.5 py-2 text-xs sm:text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 cursor-pointer"
          style={{ backgroundColor: surfaceColor, color: textColor }}
        >
          {copied ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : (
            <Share2 className="h-4 w-4" style={{ color: primaryColor }} />
          )}
          <span>{copied ? "Link Copied" : "Share Shop"}</span>
        </button>
      </div>
    </section>
  );
}
