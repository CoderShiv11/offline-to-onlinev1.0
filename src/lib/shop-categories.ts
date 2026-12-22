import {
  ShopProfile,
  StorefrontConfig,
  StorefrontGallerySection,
  StorefrontHighlight,
  StorefrontImageItem,
} from "@/types";
import { isSafeImageSource, validateLinkUrl } from "./url";

export type ShopCategoryKey =
  | "cafe"
  | "accessories"
  | "salon"
  | "gym"
  | "clothing"
  | "mobile"
  | "bakery"
  | "general";

export interface CategoryThemePreset {
  key: ShopCategoryKey;
  label: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    accent: string;
    surface: string;
    text: string;
    muted: string;
  };
  suggestedSections: string[];
  defaultPromoHeadline: string;
  defaultPromoCta: string;
  suggestedHighlights: Array<{ title: string; description: string }>;
}

export const CATEGORY_PRESETS: Record<ShopCategoryKey, CategoryThemePreset> = {
  cafe: {
    key: "cafe",
    label: "Cafe & Restaurant",
    colors: {
      primary: "#4A2C2A",
      secondary: "#8D5B4C",
      background: "#FAF6F0",
      accent: "#C87D4B",
      surface: "#FFFFFF",
      text: "#231917",
      muted: "#6E5A54",
    },
    suggestedSections: [
      "Our Delicious Menu",
      "Food Gallery",
      "Drinks",
      "Special Dishes",
    ],
    defaultPromoHeadline: "Let's Make Your Moment Special!",
    defaultPromoCta: "View Menu",
    suggestedHighlights: [
      { title: "Fresh Food", description: "Prepared fresh with quality ingredients" },
      { title: "Cozy Ambience", description: "Welcoming space for friends and family" },
      { title: "Friendly Service", description: "Attentive hospitality every visit" },
      { title: "Great Value", description: "Thoughtfully priced menu favorites" },
    ],
  },
  accessories: {
    key: "accessories",
    label: "Accessories & Lifestyle",
    colors: {
      primary: "#1F2421",
      secondary: "#495057",
      background: "#F8F6F2",
      accent: "#C59B38",
      surface: "#FFFFFF",
      text: "#18181B",
      muted: "#6B7280",
    },
    suggestedSections: [
      "Featured Collection",
      "Men's Accessories",
      "Women's Accessories",
      "Watches & Jewellery",
    ],
    defaultPromoHeadline: "Discover Your Signature Style!",
    defaultPromoCta: "Explore Collection",
    suggestedHighlights: [
      { title: "Latest Designs", description: "Curated styles updated regularly" },
      { title: "Quality Products", description: "Durable finishes built for daily wear" },
      { title: "Multiple Collections", description: "Options for every occasion" },
      { title: "Friendly Service", description: "Helpful in-store assistance" },
    ],
  },
  salon: {
    key: "salon",
    label: "Beauty Salon & Spa",
    colors: {
      primary: "#3D312E",
      secondary: "#9B7E74",
      background: "#FAF7F5",
      accent: "#C7927E",
      surface: "#FFFFFF",
      text: "#26201E",
      muted: "#726561",
    },
    suggestedSections: [
      "Our Services",
      "Hair Styling",
      "Beauty Treatments",
      "Salon Gallery",
    ],
    defaultPromoHeadline: "Your Style, Your Confidence!",
    defaultPromoCta: "Contact Us",
    suggestedHighlights: [
      { title: "Experienced Staff", description: "Skilled stylists and beauty specialists" },
      { title: "Quality Products", description: "Trusted salon-grade care formulas" },
      { title: "Professional Services", description: "Tailored grooming and treatments" },
      { title: "Comfortable Environment", description: "Relaxing, hygienic studio space" },
    ],
  },
  gym: {
    key: "gym",
    label: "Gym & Fitness",
    colors: {
      primary: "#18181B",
      secondary: "#3F3F46",
      background: "#F4F4F5",
      accent: "#EA580C",
      surface: "#FFFFFF",
      text: "#18181B",
      muted: "#52525B",
    },
    suggestedSections: [
      "Our Facilities",
      "Gym Equipment",
      "Training Areas",
      "Membership Plans",
    ],
    defaultPromoHeadline: "Start Your Fitness Journey!",
    defaultPromoCta: "Contact Us",
    suggestedHighlights: [
      { title: "Modern Equipment", description: "Well-maintained strength and cardio gear" },
      { title: "Training Areas", description: "Dedicated zones for every workout" },
      { title: "Supportive Environment", description: "Motivating space for all levels" },
      { title: "Membership Options", description: "Flexible plans for your goals" },
    ],
  },
  clothing: {
    key: "clothing",
    label: "Clothing & Fashion",
    colors: {
      primary: "#1E293B",
      secondary: "#475569",
      background: "#F8FAFC",
      accent: "#B45309",
      surface: "#FFFFFF",
      text: "#0F172A",
      muted: "#64748B",
    },
    suggestedSections: [
      "Latest Collection",
      "Men's Fashion",
      "Women's Fashion",
      "New Arrivals",
    ],
    defaultPromoHeadline: "Refresh Your Wardrobe Today!",
    defaultPromoCta: "Explore Collection",
    suggestedHighlights: [
      { title: "New Arrivals", description: "Fresh seasonal styles in store" },
      { title: "Quality Fabrics", description: "Comfortable materials and fine fit" },
      { title: "Wide Variety", description: "Casual, festive, and everyday wear" },
      { title: "Personal Styling", description: "Friendly guidance for every look" },
    ],
  },
  mobile: {
    key: "mobile",
    label: "Mobile & Gadgets",
    colors: {
      primary: "#0F172A",
      secondary: "#334155",
      background: "#F8FAFC",
      accent: "#0284C7",
      surface: "#FFFFFF",
      text: "#0F172A",
      muted: "#64748B",
    },
    suggestedSections: [
      "Featured Smartphones",
      "Mobile Accessories",
      "Latest Arrivals",
    ],
    defaultPromoHeadline: "Upgrade Your Everyday Tech!",
    defaultPromoCta: "Visit Our Shop",
    suggestedHighlights: [
      { title: "Latest Gadgets", description: "Trending accessories and essentials" },
      { title: "Trusted Quality", description: "Carefully selected tech products" },
      { title: "Wide Selection", description: "Cases, audio, chargers, and more" },
      { title: "Helpful Support", description: "Quick assistance in store" },
    ],
  },
  bakery: {
    key: "bakery",
    label: "Bakery & Confectionery",
    colors: {
      primary: "#5C3D2E",
      secondary: "#B85C38",
      background: "#FDF8F4",
      accent: "#D97706",
      surface: "#FFFFFF",
      text: "#2D2424",
      muted: "#786862",
    },
    suggestedSections: ["Our Bakery", "Cakes", "Pastries", "Special Products"],
    defaultPromoHeadline: "Freshly Baked Happiness Every Day!",
    defaultPromoCta: "Order Now",
    suggestedHighlights: [
      { title: "Freshly Baked", description: "Warm bakes prepared daily" },
      { title: "Custom Cakes", description: "Made to order for celebrations" },
      { title: "Quality Ingredients", description: "Rich taste in every bite" },
      { title: "Friendly Service", description: "Quick pickup and custom orders" },
    ],
  },
  general: {
    key: "general",
    label: "Local Business",
    colors: {
      primary: "#183B32",
      secondary: "#374151",
      background: "#F7F5F0",
      accent: "#D97706",
      surface: "#FFFFFF",
      text: "#1F2937",
      muted: "#6B7280",
    },
    suggestedSections: ["Featured Products", "Our Services", "Gallery"],
    defaultPromoHeadline: "Visit Us for Quality & Service!",
    defaultPromoCta: "Visit Our Shop",
    suggestedHighlights: [
      { title: "Quality Products", description: "Carefully selected offerings" },
      { title: "Friendly Service", description: "Dedicated customer support" },
      { title: "Trusted Locally", description: "Serving our local community" },
      { title: "Easy Contact", description: "Reach us directly on WhatsApp or phone" },
    ],
  },
};

export function detectShopCategory(categoryText?: string | null): ShopCategoryKey {
  const lower = (categoryText ?? "").toLowerCase();
  if (/cafe|coffee|restaurant|bistro|food|dining|tea/.test(lower)) return "cafe";
  if (/bakery|cake|pastry|sweet|dessert|confection/.test(lower)) return "bakery";
  if (/salon|spa|beauty|hair|makeup|grooming|parlour|parlor/.test(lower)) return "salon";
  if (/gym|fitness|workout|yoga|crossfit|trainer/.test(lower)) return "gym";
  if (/cloth|fashion|apparel|garment|boutique|wear|saree|menswear/.test(lower)) return "clothing";
  if (/mobile|phone|gadget|electronic|laptop|tech/.test(lower)) return "mobile";
  if (/accessor|watch|jewel|bag|sunglass|handbag/.test(lower)) return "accessories";
  return "general";
}

export function resolveCategoryTheme(
  profile: ShopProfile,
  config?: StorefrontConfig | null
) {
  const key = detectShopCategory(profile.category);
  const preset = CATEGORY_PRESETS[key];
  const custom = config?.brandColors ?? {};

  return {
    preset,
    colors: {
      primary: safeHex(custom.primary, preset.colors.primary),
      secondary: safeHex(custom.secondary, preset.colors.secondary),
      background: safeHex(custom.background, preset.colors.background),
      accent: safeHex(custom.accent, preset.colors.accent),
      surface: preset.colors.surface,
      text: preset.colors.text,
      muted: preset.colors.muted,
    },
  };
}

function safeHex(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed : fallback;
}

export function createEmptyStorefrontConfig(): StorefrontConfig {
  return {
    heroBanners: [],
    gallerySections: [],
    highlights: [],
    promoBanner: {
      enabled: false,
      imageUrl: "",
      headline: "",
      subheadline: "",
      ctaLabel: "",
      ctaUrl: "",
    },
    brandColors: {},
  };
}

function sanitizeImageItem(
  raw: unknown,
  fallbackOrder: number
): StorefrontImageItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const url = typeof r.url === "string" ? r.url.trim() : "";
  if (!isSafeImageSource(url)) return null;

  return {
    id:
      typeof r.id === "string" && r.id.trim()
        ? r.id.trim().slice(0, 60)
        : `img-${fallbackOrder}`,
    url,
    title:
      typeof r.title === "string" ? r.title.trim().slice(0, 80) : "",
    caption:
      typeof r.caption === "string" ? r.caption.trim().slice(0, 140) : "",
    visible: typeof r.visible === "boolean" ? r.visible : true,
    order: Number.isFinite(Number(r.order)) ? Number(r.order) : fallbackOrder,
  };
}

export function sanitizeStorefrontConfig(
  raw: unknown
): StorefrontConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const heroBanners = (Array.isArray(obj.heroBanners) ? obj.heroBanners : [])
    .slice(0, 8)
    .map((item, idx) => sanitizeImageItem(item, idx))
    .filter((x): x is StorefrontImageItem => x !== null)
    .sort((a, b) => a.order - b.order);

  const gallerySections: StorefrontGallerySection[] = (
    Array.isArray(obj.gallerySections) ? obj.gallerySections : []
  )
    .slice(0, 8)
    .map((sec, idx) => {
      if (!sec || typeof sec !== "object") return null;
      const s = sec as Record<string, unknown>;
      const title =
        typeof s.title === "string" && s.title.trim()
          ? s.title.trim().slice(0, 80)
          : `Section ${idx + 1}`;
      const items = (Array.isArray(s.items) ? s.items : [])
        .slice(0, 20)
        .map((item, i) => sanitizeImageItem(item, i))
        .filter((x): x is StorefrontImageItem => x !== null)
        .sort((a, b) => a.order - b.order);

      return {
        id:
          typeof s.id === "string" && s.id.trim()
            ? s.id.trim().slice(0, 60)
            : `sec-${idx + 1}`,
        title,
        visible: typeof s.visible === "boolean" ? s.visible : true,
        order: Number.isFinite(Number(s.order)) ? Number(s.order) : idx,
        items,
      };
    })
    .filter((x): x is StorefrontGallerySection => x !== null)
    .sort((a, b) => a.order - b.order);

  const VALID_HIGHLIGHT_ICONS = new Set([
    "sparkles",
    "shield",
    "award",
    "clock",
    "heart",
    "star",
    "check",
  ]);

  const highlights: StorefrontHighlight[] = (
    Array.isArray(obj.highlights) ? obj.highlights : []
  )
    .slice(0, 4)
    .map((h, idx) => {
      if (!h || typeof h !== "object") return null;
      const r = h as Record<string, unknown>;
      const title =
        typeof r.title === "string" ? r.title.trim().slice(0, 60) : "";
      if (!title) return null;
      const icon = VALID_HIGHLIGHT_ICONS.has(String(r.icon))
        ? (r.icon as StorefrontHighlight["icon"])
        : "sparkles";
      return {
        id:
          typeof r.id === "string" && r.id.trim()
            ? r.id.trim().slice(0, 50)
            : `hl-${idx + 1}`,
        title,
        description:
          typeof r.description === "string"
            ? r.description.trim().slice(0, 140)
            : "",
        icon,
      };
    })
    .filter((x): x is StorefrontHighlight => x !== null);

  const p = (obj.promoBanner ?? {}) as Record<string, unknown>;
  const rawImageUrl =
    typeof p.imageUrl === "string" ? p.imageUrl.trim() : "";
  const rawCtaUrl = typeof p.ctaUrl === "string" ? p.ctaUrl.trim() : "";
  const ctaCheck = rawCtaUrl ? validateLinkUrl(rawCtaUrl) : null;

  const promoBanner = {
    enabled: Boolean(p.enabled),
    imageUrl: isSafeImageSource(rawImageUrl) ? rawImageUrl : "",
    headline:
      typeof p.headline === "string" ? p.headline.trim().slice(0, 100) : "",
    subheadline:
      typeof p.subheadline === "string"
        ? p.subheadline.trim().slice(0, 180)
        : "",
    ctaLabel:
      typeof p.ctaLabel === "string" ? p.ctaLabel.trim().slice(0, 40) : "",
    ctaUrl: ctaCheck?.valid ? ctaCheck.normalized : "",
  };

  const bc = (obj.brandColors ?? {}) as Record<string, unknown>;
  const brandColors = {
    primary:
      typeof bc.primary === "string" && /^#[0-9a-f]{6}$/i.test(bc.primary.trim())
        ? bc.primary.trim()
        : undefined,
    secondary:
      typeof bc.secondary === "string" &&
      /^#[0-9a-f]{6}$/i.test(bc.secondary.trim())
        ? bc.secondary.trim()
        : undefined,
    background:
      typeof bc.background === "string" &&
      /^#[0-9a-f]{6}$/i.test(bc.background.trim())
        ? bc.background.trim()
        : undefined,
    accent:
      typeof bc.accent === "string" && /^#[0-9a-f]{6}$/i.test(bc.accent.trim())
        ? bc.accent.trim()
        : undefined,
  };

  return {
    heroBanners,
    gallerySections,
    highlights,
    promoBanner,
    brandColors,
  };
}
