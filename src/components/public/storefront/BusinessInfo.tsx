"use client";

import React from "react";
import { Clock, MapPin, MessageCircle, Phone } from "lucide-react";
import { LinkItem, ShopProfile } from "@/types";
import { getSafeExternalHref } from "@/lib/url";

interface BusinessInfoProps {
  profile: ShopProfile;
  links: LinkItem[];
  primaryColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  onLinkClick?: (linkId: string) => void;
  isPreview?: boolean;
}

export function BusinessInfo({
  profile,
  links,
  primaryColor,
  surfaceColor,
  textColor,
  mutedColor,
  onLinkClick,
  isPreview = false,
}: BusinessInfoProps) {
  const mapsLink = links.find((l) => l.platform === "google-maps");
  const phoneLink = links.find((l) => l.platform === "phone");
  const waLink = links.find((l) => l.platform === "whatsapp");

  const locationHref = mapsLink
    ? getSafeExternalHref(mapsLink.url)
    : profile.address?.trim()
    ? `https://maps.google.com/?q=${encodeURIComponent(
        `${profile.shopName ? profile.shopName + " " : ""}${profile.address.trim()}`
      )}`
    : "";

  const phoneDigits = (profile.phone ?? "").replace(/[^\d+]/g, "");
  const phoneHref = phoneLink
    ? getSafeExternalHref(phoneLink.url)
    : phoneDigits.length >= 5
    ? `tel:${phoneDigits}`
    : "";
  const phoneLabel = profile.phone?.trim() || phoneLink?.title || "";

  const waDigits = (profile.whatsappNumber ?? "").replace(/\D/g, "");
  const waHref = waLink
    ? getSafeExternalHref(waLink.url)
    : waDigits.length >= 6
    ? `https://wa.me/${waDigits}`
    : "";
  const waLabel = profile.whatsappNumber?.trim()
    ? `WhatsApp ${profile.whatsappNumber.trim()}`
    : waLink?.title || "Chat on WhatsApp";

  const cards: Array<{
    key: string;
    label: string;
    value: string;
    href?: string;
    external?: boolean;
    linkId?: string;
    icon: React.ReactNode;
    iconBg: string;
    iconColor: string;
  }> = [];

  if (profile.address?.trim() || locationHref) {
    cards.push({
      key: "location",
      label: "Location",
      value: profile.address?.trim() || "Open in Google Maps",
      href: locationHref || undefined,
      external: true,
      linkId: mapsLink?.id,
      icon: <MapPin className="h-4 w-4" />,
      iconBg: `${primaryColor}15`,
      iconColor: primaryColor,
    });
  }

  if (profile.businessHours?.trim()) {
    cards.push({
      key: "hours",
      label: "Opening Hours",
      value: profile.businessHours.trim(),
      icon: <Clock className="h-4 w-4" />,
      iconBg: "rgba(217, 119, 6, 0.14)",
      iconColor: "#B45309",
    });
  }

  if (phoneHref && phoneLabel) {
    cards.push({
      key: "phone",
      label: "Phone",
      value: phoneLabel,
      href: phoneHref,
      external: false,
      linkId: phoneLink?.id,
      icon: <Phone className="h-4 w-4" />,
      iconBg: "rgba(14, 165, 233, 0.14)",
      iconColor: "#0284C7",
    });
  }

  if (waHref) {
    cards.push({
      key: "whatsapp",
      label: "WhatsApp",
      value: waLabel,
      href: waHref,
      external: true,
      linkId: waLink?.id,
      icon: <MessageCircle className="h-4 w-4" />,
      iconBg: "rgba(22, 163, 74, 0.14)",
      iconColor: "#16A34A",
    });
  }

  if (cards.length === 0) return null;

  return (
    <section
      aria-label="Business information"
      className="px-4 sm:px-8 py-2"
    >
      <div
        className={`grid gap-3 ${
          isPreview || cards.length === 1
            ? "grid-cols-1"
            : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        {cards.map((card) => {
          const inner = (
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: card.iconBg, color: card.iconColor }}
              >
                {card.icon}
              </div>
              <div className="min-w-0">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: mutedColor }}
                >
                  {card.label}
                </p>
                <p
                  className="mt-0.5 text-sm font-semibold leading-snug break-words"
                  style={{ color: textColor }}
                >
                  {card.value}
                </p>
              </div>
            </div>
          );

          if (card.href) {
            return (
              <a
                key={card.key}
                href={card.href}
                target={card.external ? "_blank" : undefined}
                rel={card.external ? "noopener noreferrer" : undefined}
                onClick={() => {
                  if (card.linkId) onLinkClick?.(card.linkId);
                }}
                className="block rounded-2xl border border-black/10 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                style={{ backgroundColor: surfaceColor }}
              >
                {inner}
              </a>
            );
          }

          return (
            <div
              key={card.key}
              className="rounded-2xl border border-black/10 p-4 shadow-sm"
              style={{ backgroundColor: surfaceColor }}
            >
              {inner}
            </div>
          );
        })}
      </div>
    </section>
  );
}
