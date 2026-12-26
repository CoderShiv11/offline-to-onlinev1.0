import {
  AppearanceSettings,
  ButtonRadius,
  ButtonShadow,
  FontStyle,
  ProfileShape,
  ThemeId,
} from "@/types";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  previewSwatches: [string, string, string];
  settings: AppearanceSettings;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "minimal-white",
    name: "Classic Studio",
    description: "Pure editorial clarity with refined typography and subtle structure",
    previewSwatches: ["#FFFFFF", "#F8FAFC", "#1A1C1E"],
    settings: {
      themeId: "minimal-white",
      backgroundType: "solid",
      backgroundColor: "#FCFAF7",
      backgroundGradient: "",
      backgroundImage: "",
      backgroundOverlayOpacity: 0,
      buttonBgColor: "#FFFFFF",
      buttonTextColor: "#1A1C1E",
      buttonBorderColor: "#E5E7EB",
      buttonRadius: "sm",
      buttonShadow: "soft",
      textColor: "#1A1C1E",
      mutedTextColor: "#4B5563",
      accentColor: "#111827",
      cardBgColor: "#FFFFFF",
      fontStyle: "jakarta",
      profileShape: "rounded",
      animationStyle: "fade",
    },
  },
  {
    id: "business-professional",
    name: "Heritage Navy",
    description: "Sophisticated and trustworthy professional look for established businesses",
    previewSwatches: ["#F1F5F9", "#FFFFFF", "#1E3A8A"],
    settings: {
      themeId: "business-professional",
      backgroundType: "solid",
      backgroundColor: "#F8FAFC",
      backgroundGradient: "",
      backgroundImage: "",
      backgroundOverlayOpacity: 0,
      buttonBgColor: "#FFFFFF",
      buttonTextColor: "#0F172A",
      buttonBorderColor: "#CBD5E1",
      buttonRadius: "md",
      buttonShadow: "none",
      textColor: "#0F172A",
      mutedTextColor: "#64748B",
      accentColor: "#1E3A8A",
      cardBgColor: "#FFFFFF",
      fontStyle: "jakarta",
      profileShape: "rounded",
      animationStyle: "none",
    },
  },
  {
    id: "dark-premium",
    name: "Midnight Atelier",
    description: "Subtle dark mode with professional depth and focused hierarchy",
    previewSwatches: ["#0F172A", "#1E293B", "#F8FAFC"],
    settings: {
      themeId: "dark-premium",
      backgroundType: "solid",
      backgroundColor: "#0F172A",
      backgroundGradient: "",
      backgroundImage: "",
      backgroundOverlayOpacity: 0,
      buttonBgColor: "#1E293B",
      buttonTextColor: "#F8FAFC",
      buttonBorderColor: "#334155",
      buttonRadius: "md",
      buttonShadow: "none",
      textColor: "#F8FAFC",
      mutedTextColor: "#94A3B8",
      accentColor: "#38BDF8",
      cardBgColor: "#1E293B",
      fontStyle: "jakarta",
      profileShape: "rounded",
      animationStyle: "fade",
    },
  },
  {
    id: "black-gold",
    name: "Boutique Slate",
    description: "High-end neutral tones for a premium shop-front experience",
    previewSwatches: ["#18181B", "#27272A", "#D4D4D8"],
    settings: {
      themeId: "black-gold",
      backgroundType: "solid",
      backgroundColor: "#18181B",
      backgroundGradient: "",
      backgroundImage: "",
      backgroundOverlayOpacity: 0,
      buttonBgColor: "#27272A",
      buttonTextColor: "#FAFAFA",
      buttonBorderColor: "#3F3F46",
      buttonRadius: "sm",
      buttonShadow: "none",
      textColor: "#FAFAFA",
      mutedTextColor: "#A1A1AA",
      accentColor: "#D4D4D8",
      cardBgColor: "#27272A",
      fontStyle: "jakarta",
      profileShape: "rounded",
      animationStyle: "none",
    },
  },
];

export function getButtonRadiusClass(radius: ButtonRadius): string {
  switch (radius) {
    case "none":
      return "rounded-none";
    case "sm":
      return "rounded-sm";
    case "md":
      return "rounded-md";
    case "lg":
      return "rounded-lg";
    case "full":
      return "rounded-xl";
  }
}

export function getButtonShadowStyle(
  shadow: ButtonShadow,
  accentColor: string
): string {
  switch (shadow) {
    case "none":
      return "none";
    case "soft":
      return "0 1px 2px 0 rgba(0, 0, 0, 0.05)";
    case "medium":
      return "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)";
    case "glow":
      return "0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)";
    case "hard":
      return `2px 2px 0px 0px ${accentColor}`;
  }
}

export function getProfileShapeClass(shape: ProfileShape): string {
  switch (shape) {
    case "circle":
      return "rounded-full";
    case "rounded":
      return "rounded-xl";
    case "square":
      return "rounded-sm";
  }
}

export function getFontFamilyClass(font: FontStyle): string {
  switch (font) {
    case "sans":
      return "font-sans";
    case "jakarta":
      return "font-jakarta";
    case "playfair":
      return "font-playfair";
    case "space":
      return "font-space";
    case "mono":
      return "font-mono";
  }
}

export function getThemePresetById(id: ThemeId): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
}
