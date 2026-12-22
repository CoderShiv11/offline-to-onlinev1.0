"use client";

import React from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  Heart,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { StorefrontHighlight } from "@/types";

interface WhyChooseUsProps {
  highlights: StorefrontHighlight[];
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  isPreview?: boolean;
}

function HighlightIcon({
  icon,
  className,
  style,
}: {
  icon: StorefrontHighlight["icon"];
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (icon) {
    case "shield":
      return <ShieldCheck className={className} style={style} />;
    case "award":
      return <Award className={className} style={style} />;
    case "clock":
      return <Clock className={className} style={style} />;
    case "heart":
      return <Heart className={className} style={style} />;
    case "star":
      return <Star className={className} style={style} />;
    case "check":
      return <CheckCircle2 className={className} style={style} />;
    default:
      return <Sparkles className={className} style={style} />;
  }
}

export function WhyChooseUs({
  highlights,
  primaryColor,
  accentColor,
  surfaceColor,
  textColor,
  mutedColor,
  isPreview = false,
}: WhyChooseUsProps) {
  const items = highlights.filter((h) => h.title.trim().length > 0).slice(0, 4);
  if (items.length === 0) return null;

  return (
    <section aria-label="Why choose us" className="px-4 sm:px-8 py-4 space-y-3.5">
      <h2
        className="font-jakarta text-lg sm:text-xl font-bold tracking-tight"
        style={{ color: textColor }}
      >
        Why Choose Us
      </h2>

      <div
        className={`grid gap-3 ${
          isPreview ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        }`}
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl border border-black/10 p-4 shadow-sm space-y-2"
            style={{ backgroundColor: surfaceColor }}
          >
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${accentColor}1E` }}
            >
              <HighlightIcon
                icon={item.icon}
                className="h-5 w-5"
                style={{ color: primaryColor }}
              />
            </div>
            <h3
              className="text-sm font-bold leading-snug"
              style={{ color: textColor }}
            >
              {item.title}
            </h3>
            {item.description && (
              <p className="text-xs leading-relaxed" style={{ color: mutedColor }}>
                {item.description}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
