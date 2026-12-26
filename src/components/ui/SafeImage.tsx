"use client";

import React, { useEffect, useState } from "react";
import { isSafeImageSource } from "@/lib/url";

interface SafeImageProps {
  src?: string | null;
  alt?: string | null;
  className?: string;
  fallbackText?: string | null;
  fallbackClassName?: string;
  fallbackIcon?: React.ReactNode;
}

export function SafeImage({
  src = "",
  alt = "Image",
  className = "",
  fallbackText = "OS",
  fallbackClassName = "",
  fallbackIcon,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);
  const safeSrc = typeof src === "string" ? src : "";
  const safeAlt = typeof alt === "string" && alt.trim() ? alt : "Image";
  const safeFallback =
    typeof fallbackText === "string" && fallbackText.trim()
      ? fallbackText.trim()
      : "OS";
  const validSrc = isSafeImageSource(safeSrc);

  useEffect(() => {
    setHasError(false);
  }, [safeSrc]);

  if (!validSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={safeAlt}
        className={`flex items-center justify-center bg-slate-900 text-amber-300 font-bold select-none ${fallbackClassName} ${className}`}
      >
        {fallbackIcon ?? <span>{safeFallback.slice(0, 2).toUpperCase()}</span>}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safeSrc}
      alt={safeAlt}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
