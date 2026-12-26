export type PlatformType =
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "youtube"
  | "google-reviews"
  | "google-maps"
  | "website"
  | "telegram"
  | "phone"
  | "email"
  | "twitter"
  | "linkedin"
  | "custom";

export interface LinkItem {
  id: string;
  profileId: string;
  title: string;
  url: string;
  platform: PlatformType;
  icon: string;
  description: string;
  enabled: boolean;
  order: number;
  customBgColor?: string;
  customTextColor?: string;
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShopProfile {
  id: string;
  shopName: string;
  username: string;
  tagline: string;
  description: string;
  address: string;
  profileImage: string;
  coverImage: string;
  showCoverImage: boolean;
  phone: string;
  whatsappNumber: string;
  email: string;
  instagramUsername: string;
  businessHours: string;
  category: string;
  verifiedBadge: boolean;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type ThemeId =
  | "minimal-white"
  | "dark-premium"
  | "glassmorphism"
  | "gradient-modern"
  | "business-professional"
  | "neon-modern"
  | "soft-pastel"
  | "black-gold";

export type BackgroundType = "solid" | "gradient" | "image";
export type ButtonRadius = "none" | "sm" | "md" | "lg" | "full";
export type ButtonShadow = "none" | "soft" | "medium" | "glow" | "hard";
export type FontStyle = "sans" | "jakarta" | "playfair" | "space" | "mono";
export type ProfileShape = "circle" | "rounded" | "square";
export type AnimationStyle = "none" | "fade" | "slide" | "pop";

export interface StorefrontImageItem {
  id: string;
  url: string;
  title: string;
  caption?: string;
  visible: boolean;
  order: number;
}

export interface StorefrontGallerySection {
  id: string;
  title: string;
  visible: boolean;
  order: number;
  items: StorefrontImageItem[];
}

export interface StorefrontHighlight {
  id: string;
  title: string;
  description: string;
  icon: "sparkles" | "shield" | "award" | "clock" | "heart" | "star" | "check";
}

export interface StorefrontPromoBanner {
  enabled: boolean;
  imageUrl: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaUrl: string;
}

export interface StorefrontBrandColors {
  primary?: string;
  secondary?: string;
  background?: string;
  accent?: string;
}

export interface StorefrontConfig {
  heroBanners: StorefrontImageItem[];
  gallerySections: StorefrontGallerySection[];
  highlights: StorefrontHighlight[];
  promoBanner: StorefrontPromoBanner;
  brandColors: StorefrontBrandColors;
}

export interface AppearanceSettings {
  id?: string;
  profileId?: string;
  themeId: ThemeId;
  backgroundType: BackgroundType;
  backgroundColor: string;
  backgroundGradient: string;
  backgroundImage: string;
  backgroundOverlayOpacity: number;
  buttonBgColor: string;
  buttonTextColor: string;
  buttonBorderColor: string;
  buttonRadius: ButtonRadius;
  buttonShadow: ButtonShadow;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  cardBgColor: string;
  fontStyle: FontStyle;
  profileShape: ProfileShape;
  animationStyle: AnimationStyle;
  storefrontConfig?: StorefrontConfig | null;
}

export interface ClickEvent {
  id: string;
  linkId: string;
  linkTitle: string;
  platform: PlatformType;
  timestamp: string;
}

export interface AnalyticsData {
  totalClicks: number;
  clicksByLink: Record<string, number>;
  history: ClickEvent[];
}

export interface LinkInput {
  title: string;
  url: string;
  platform: PlatformType;
  description: string;
  enabled: boolean;
  customBgColor?: string;
  customTextColor?: string;
  featured?: boolean;
}

export interface SmartLinkStore {
  version: number;
  profile: ShopProfile;
  links: LinkItem[];
  appearance: AppearanceSettings;
  analytics: AnalyticsData;
  settings: {
    adminPassword: string;
  };
}

export type AdminRole = "platform_owner" | "shop_admin";

export interface ShopAdminAssignment {
  id: string;
  profileId: string;
  userId: string | null;
  email: string;
  createdAt: string;
}

export interface ShopWorkspaceData {
  profile: ShopProfile;
  links: LinkItem[];
  appearance: AppearanceSettings;
  analytics: AnalyticsData;
  admins: ShopAdminAssignment[];
}

export interface CreateShopInput {
  shopName: string;
  username: string;
  tagline?: string;
  category?: string;
  description?: string;
  address?: string;
  phone?: string;
  adminEmail: string;
  adminPassword?: string;
  isPublished?: boolean;
}

export type AdminTab =
  | "dashboard"
  | "profile"
  | "links"
  | "storefront"
  | "appearance"
  | "preview"
  | "settings"
  | "audit";
