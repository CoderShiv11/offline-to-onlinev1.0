export type AppMode = "all" | "storefront" | "admin";

export function getAppMode(): AppMode {
  const raw = process.env.APP_MODE?.trim().toLowerCase();
  if (raw === "storefront" || raw === "admin") {
    return raw;
  }
  return "all";
}

export function isStorefrontSurfaceEnabled(): boolean {
  const mode = getAppMode();
  return mode === "all" || mode === "storefront";
}

export function isAdminSurfaceEnabled(): boolean {
  const mode = getAppMode();
  return mode === "all" || mode === "admin";
}
