"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Menu, Plus, Store } from "lucide-react";
import {
  AdminRole,
  AdminTab,
  AppearanceSettings,
  CreateShopInput,
  LinkInput,
  LinkItem,
  ShopProfile,
  ShopWorkspaceData,
  StorefrontConfig,
} from "@/types";
import { PLATFORM_BRANDING } from "@/lib/branding";
import { useToast } from "@/context/ToastContext";
import { getThemePresetById } from "@/lib/themes";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { AdminSidebar } from "./AdminSidebar";
import { DashboardSection } from "./DashboardSection";
import { ProfileSection } from "./ProfileSection";
import { LinksSection } from "./LinksSection";
import { AppearanceSection } from "./AppearanceSection";
import { StorefrontMediaSection } from "./StorefrontMediaSection";
import { PreviewSection } from "./PreviewSection";
import { SettingsSection } from "./SettingsSection";
import { AuditLogSection } from "./AuditLogSection";
import { LinkModal } from "./LinkModal";
import { CreateShopModal } from "./CreateShopModal";
import {
  assignShopAdminAction,
  createLinkAction,
  createShopAction,
  deleteLinkAction,
  deleteShopAction,
  logoutAction,
  refreshShopAnalyticsAction,
  removeShopAdminAction,
  reorderLinksAction,
  resetAnalyticsAction,
  toggleLinkAction,
  toggleShopPublishedAction,
  updateAppearanceAction,
  updateLinkAction,
  updateProfileAction,
  updateStorefrontConfigAction,
} from "@/app/actions/admin";

interface AdminDashboardClientProps {
  initialShops: ShopWorkspaceData[];
  role: AdminRole;
  adminEmail: string;
}

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Overview",
    subtitle: "Store performance and summary",
  },
  profile: {
    title: "Shop Profile",
    subtitle: "Manage business identity and contact details",
  },
  links: {
    title: "Store Links",
    subtitle: "Manage and organize your business links",
  },
  appearance: {
    title: "Design Studio",
    subtitle: "Customize your storefront appearance",
  },
  storefront: {
    title: "Storefront Gallery & Design",
    subtitle: "Hero banners, category galleries, highlights & promo CTA",
  },
  preview: {
    title: "Live Preview",
    subtitle: "Review your public store experience",
  },
  settings: {
    title: "Settings",
    subtitle: "Shop administrators, backups, and lifecycle",
  },
  audit: {
    title: "Audit Log & Rollback",
    subtitle: "Immutable admin activity trail and safe config rollbacks",
  },
};

export function AdminDashboardClient({
  initialShops,
  role,
  adminEmail,
}: AdminDashboardClientProps) {
  const { showToast } = useToast();

  const [shops, setShops] = useState<ShopWorkspaceData[]>(initialShops);
  const [selectedShopId, setSelectedShopId] = useState<string>(
    initialShops[0]?.profile.id ?? ""
  );

  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [createShopOpen, setCreateShopOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkItem | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshingAnalytics, setRefreshingAnalytics] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");

  const clicksByShop = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of shops) {
      map[s.profile.id] = s.analytics.totalClicks;
    }
    return map;
  }, [shops]);

  const activeShop = useMemo(
    () => shops.find((s) => s.profile.id === selectedShopId) ?? shops[0] ?? null,
    [shops, selectedShopId]
  );

  const activeShopId = activeShop?.profile.id ?? "";

  useEffect(() => {
    if (activeTab !== "dashboard" || !activeShopId) return;
    let cancelled = false;
    setRefreshingAnalytics(true);
    setAnalyticsError("");
    refreshShopAnalyticsAction(activeShopId)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setShops((prev) =>
            prev.map((s) =>
              s.profile.id === activeShopId ? { ...s, analytics: res.data } : s
            )
          );
        } else {
          setAnalyticsError(res.error);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAnalyticsError(
            err instanceof Error ? err.message : "Could not load analytics."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setRefreshingAnalytics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, activeShopId]);

  const isPlatformOwner = role === "platform_owner";

  const updateActiveShop = (
    updater: (shop: ShopWorkspaceData) => ShopWorkspaceData
  ) => {
    if (!activeShop) return;
    const targetId = activeShop.profile.id;
    setShops((prev) =>
      prev.map((s) => (s.profile.id === targetId ? updater(s) : s))
    );
  };

  const handleOpenAddModal = () => {
    if (!activeShop) return;
    setEditingLink(null);
    setLinkModalOpen(true);
  };

  const handleOpenEditModal = (link: LinkItem) => {
    setEditingLink(link);
    setLinkModalOpen(true);
  };

  const handleCreateShop = async (input: CreateShopInput) => {
    const res = await createShopAction(input);
    if (res.ok) {
      setShops((prev) => [...prev, res.data]);
      setSelectedShopId(res.data.profile.id);
      setActiveTab("dashboard");
      showToast("Shop created", "success", res.notice);
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    }
    return res;
  };

  const handleToggleShopStatus = async (
    shopId: string,
    isPublished: boolean
  ) => {
    const res = await toggleShopPublishedAction(shopId, isPublished);
    if (res.ok) {
      setShops((prev) =>
        prev.map((s) =>
          s.profile.id === shopId
            ? { ...s, profile: { ...s.profile, ...res.data } }
            : s
        )
      );
      showToast(
        isPublished ? "Shop is now Live" : "Shop suspended (Off)",
        "info"
      );
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Could not update shop status", "error", res.error);
    }
  };

  const handleDeleteShop = async (shopId?: string) => {
    const targetId = shopId ?? activeShop?.profile.id;
    if (!targetId) return;
    const res = await deleteShopAction(targetId);
    if (res.ok) {
      const remaining = shops.filter((s) => s.profile.id !== targetId);
      setShops(remaining);
      if (selectedShopId === targetId || !selectedShopId) {
        setSelectedShopId(remaining[0]?.profile.id ?? "");
        setActiveTab("dashboard");
      }
      showToast("Shop deleted", "info");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Could not delete shop", "error", res.error);
    }
  };

  const handleAssignAdmin = async (email: string) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const res = await assignShopAdminAction(activeShop.profile.id, email);
    if (res.ok) {
      updateActiveShop((s) => ({ ...s, admins: res.data }));
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    }
    return res;
  };

  const handleRemoveAdmin = async (assignmentId: string) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const res = await removeShopAdminAction(
      activeShop.profile.id,
      assignmentId
    );
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        admins: s.admins.filter((a) => a.id !== assignmentId),
      }));
      showToast("Administrator removed", "info");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Could not remove administrator", "error", res.error);
    }
    return res;
  };

  const handleSaveLink = async (input: LinkInput) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const profileId = activeShop.profile.id;

    if (editingLink) {
      const res = await updateLinkAction(editingLink.id, profileId, input);
      if (res.ok) {
        showToast("Link updated", "success");
        updateActiveShop((s) => ({
          ...s,
          links: s.links.map((l) =>
            l.id === editingLink.id ? { ...l, ...res.data } : l
          ),
        }));
      } else if (res.unauthorized) {
        window.location.href = "/admin/login?error=unauthorized";
      }
      return res;
    }

    const res = await createLinkAction(profileId, input);
    if (res.ok) {
      showToast("Link added", "success");
      updateActiveShop((s) => ({
        ...s,
        links: [...s.links, res.data],
      }));
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    }
    return res;
  };

  const handleDeleteLink = async (id: string) => {
    if (!activeShop) return;
    const res = await deleteLinkAction(id, activeShop.profile.id);
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        links: s.links.filter((l) => l.id !== id),
      }));
      showToast("Link removed", "info");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Failed to delete link", "error", res.error);
    }
  };

  const handleToggleLink = async (id: string) => {
    if (!activeShop) return;
    const target = activeShop.links.find((l) => l.id === id);
    const newActive = !target?.enabled;
    const res = await toggleLinkAction(id, activeShop.profile.id, newActive);
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        links: s.links.map((l) =>
          l.id === id ? { ...l, enabled: newActive } : l
        ),
      }));
      showToast(newActive ? "Link enabled" : "Link disabled", "info");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Failed to toggle link", "error", res.error);
    }
  };

  const handleReorderLinks = async (orderedIds: string[]) => {
    if (!activeShop) return;
    const res = await reorderLinksAction(activeShop.profile.id, orderedIds);
    if (res.ok) {
      updateActiveShop((s) => {
        const map = new Map(s.links.map((l) => [l.id, l]));
        const reordered: LinkItem[] = [];
        for (const id of orderedIds) {
          const found = map.get(id);
          if (found) {
            reordered.push(found);
            map.delete(id);
          }
        }
        for (const leftover of map.values()) {
          reordered.push(leftover);
        }
        return {
          ...s,
          links: reordered.map((item, idx) => ({ ...item, order: idx })),
        };
      });
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Failed to reorder links", "error", res.error);
    }
  };

  const handleUpdateProfile = async (partial: Partial<ShopProfile>) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const res = await updateProfileAction(activeShop.profile.id, partial);
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        profile: { ...s.profile, ...res.data },
      }));
      showToast("Profile updated", "success");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    }
    return res;
  };

  const handleUpdateAppearance = async (settings: AppearanceSettings) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const res = await updateAppearanceAction(activeShop.profile.id, settings);
    if (res.ok) {
      updateActiveShop((s) => ({ ...s, appearance: settings }));
      showToast("Appearance saved", "success");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Failed to save appearance", "error", res.error);
    }
    return res;
  };

  const handleRefreshAnalytics = async (targetShopId?: string) => {
    const shopId = targetShopId ?? activeShop?.profile.id;
    if (!shopId) return;
    setRefreshingAnalytics(true);
    setAnalyticsError("");
    try {
      const res = await refreshShopAnalyticsAction(shopId);
      if (res.ok) {
        setShops((prev) =>
          prev.map((s) =>
            s.profile.id === shopId ? { ...s, analytics: res.data } : s
          )
        );
      } else if (res.unauthorized) {
        window.location.href = "/admin/login?error=unauthorized";
      } else {
        setAnalyticsError(res.error);
        showToast("Could not refresh analytics", "error", res.error);
      }
    } finally {
      setRefreshingAnalytics(false);
    }
  };

  const handleResetAnalytics = async () => {
    if (!activeShop) return;
    const res = await resetAnalyticsAction(activeShop.profile.id);
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        analytics: { totalClicks: 0, clicksByLink: {}, history: [] },
      }));
      showToast("Analytics reset", "info");
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    } else {
      showToast("Failed to reset analytics", "error", res.error);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logoutAction();
    window.location.href = "/admin/login";
  };

  const handleImageUploaded = (
    field: "profileImage" | "coverImage",
    url: string
  ) => {
    updateActiveShop((s) => ({
      ...s,
      profile: { ...s.profile, [field]: url },
    }));
  };

  const handleSaveStorefrontConfig = async (config: StorefrontConfig) => {
    if (!activeShop) return { ok: false, error: "No shop selected." };
    const res = await updateStorefrontConfigAction(
      activeShop.profile.id,
      config
    );
    if (res.ok) {
      updateActiveShop((s) => ({
        ...s,
        appearance: { ...s.appearance, storefrontConfig: res.data },
      }));
    } else if (res.unauthorized) {
      window.location.href = "/admin/login?error=unauthorized";
    }
    return res;
  };

  const activeLinksCount = activeShop
    ? activeShop.links.filter((l) => l.enabled).length
    : 0;
  const headerInfo = activeShop
    ? TAB_TITLES[activeTab]
    : {
        title: `${PLATFORM_BRANDING.name} Console`,
        subtitle: PLATFORM_BRANDING.tagline,
      };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-slate-900 flex flex-col lg:flex-row antialiased">
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        shops={shops.map((s) => s.profile)}
        activeShop={activeShop?.profile ?? null}
        onSelectShop={(id) => {
          setSelectedShopId(id);
          setEditingLink(null);
        }}
        onOpenCreateShop={
          isPlatformOwner ? () => setCreateShopOpen(true) : undefined
        }
        role={role}
        adminEmail={adminEmail}
        activeLinksCount={activeLinksCount}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-md px-6 py-4">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition-colors"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-slate-900 tracking-tight">
                  {headerInfo.title}
                </h1>
                <p className="hidden sm:block truncate text-[11px] font-semibold text-slate-400 uppercase tracking-widest">
                  {headerInfo.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {isPlatformOwner && (
                <button
                  type="button"
                  onClick={() => setCreateShopOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="hidden sm:inline uppercase tracking-widest">
                    New Shop
                  </span>
                </button>
              )}

              {activeShop && activeTab !== "links" && (
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 transition-all cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline uppercase tracking-widest">
                    Add Link
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 p-6 sm:p-10 max-w-5xl w-full mx-auto">
          {!activeShop ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Store className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                {isPlatformOwner
                  ? "No shops created yet"
                  : "No shop assigned to your account"}
              </h2>
              <p className="mt-2 mx-auto max-w-md text-sm text-slate-500 leading-relaxed">
                {isPlatformOwner
                  ? `Create your first shop on ${PLATFORM_BRANDING.name} to provision its independent administrator, profile, links, and public page.`
                  : `Your account does not have an assigned shop yet. Ask the ${PLATFORM_BRANDING.name} platform owner to assign you to a shop.`}
              </p>
              {isPlatformOwner && (
                <button
                  type="button"
                  onClick={() => setCreateShopOpen(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create First Shop</span>
                </button>
              )}
            </div>
          ) : (
            <ErrorBoundary key={activeShop.profile.id} sectionName={headerInfo.title}>
              {activeTab === "dashboard" && (
                <DashboardSection
                  profile={activeShop.profile}
                  shops={shops.map((s) => s.profile)}
                  clicksByShop={clicksByShop}
                  isPlatformOwner={isPlatformOwner}
                  onSelectShop={(id) => {
                    setSelectedShopId(id);
                    setEditingLink(null);
                  }}
                  onToggleShopStatus={handleToggleShopStatus}
                  onDeleteShop={handleDeleteShop}
                  links={activeShop.links}
                  analytics={activeShop.analytics}
                  analyticsError={analyticsError}
                  onRefreshAnalytics={() =>
                    handleRefreshAnalytics(activeShop.profile.id)
                  }
                  refreshingAnalytics={refreshingAnalytics}
                  onNavigate={setActiveTab}
                  onOpenNewLink={handleOpenAddModal}
                />
              )}

              {activeTab === "profile" && (
                <ProfileSection
                  profile={activeShop.profile}
                  shops={shops.map((s) => s.profile)}
                  isPlatformOwner={isPlatformOwner}
                  onSelectShop={(id) => {
                    setSelectedShopId(id);
                    setEditingLink(null);
                  }}
                  onToggleShopStatus={handleToggleShopStatus}
                  onDeleteShop={handleDeleteShop}
                  links={activeShop.links}
                  appearance={activeShop.appearance}
                  onSaveProfile={handleUpdateProfile}
                  onImageUploaded={handleImageUploaded}
                  onUnauthorized={() =>
                    (window.location.href = "/admin/login?error=unauthorized")
                  }
                />
              )}

              {activeTab === "links" && (
                <LinksSection
                  profile={activeShop.profile}
                  links={activeShop.links}
                  appearance={activeShop.appearance}
                  analytics={activeShop.analytics}
                  onAddNew={handleOpenAddModal}
                  onEdit={handleOpenEditModal}
                  onDelete={handleDeleteLink}
                  onToggle={handleToggleLink}
                  onReorder={handleReorderLinks}
                />
              )}

              {activeTab === "storefront" && (
                <StorefrontMediaSection
                  profile={activeShop.profile}
                  links={activeShop.links}
                  appearance={activeShop.appearance}
                  isPlatformOwner={isPlatformOwner}
                  onSaveStorefrontConfig={handleSaveStorefrontConfig}
                  onUnauthorized={() =>
                    (window.location.href = "/admin/login?error=unauthorized")
                  }
                />
              )}

              {activeTab === "appearance" && (
                <AppearanceSection
                  profile={activeShop.profile}
                  links={activeShop.links}
                  appearance={activeShop.appearance}
                  isPlatformOwner={isPlatformOwner}
                  onUpdateAppearance={(partial) =>
                    handleUpdateAppearance({
                      ...activeShop.appearance,
                      ...partial,
                    })
                  }
                  onApplyPreset={(themeId) => {
                    const preset = getThemePresetById(themeId);
                    handleUpdateAppearance({
                      ...activeShop.appearance,
                      ...preset.settings,
                    });
                  }}
                />
              )}

              {activeTab === "preview" && (
                <PreviewSection
                  profile={activeShop.profile}
                  links={activeShop.links}
                  appearance={activeShop.appearance}
                />
              )}

              {activeTab === "settings" && (
                <SettingsSection
                  store={{
                    profile: activeShop.profile,
                    links: activeShop.links,
                    appearance: activeShop.appearance,
                    analytics: activeShop.analytics,
                  }}
                  admins={activeShop.admins}
                  role={role}
                  onResetAnalytics={handleResetAnalytics}
                  onAssignAdmin={handleAssignAdmin}
                  onRemoveAdmin={handleRemoveAdmin}
                  onDeleteShop={() => handleDeleteShop(activeShop.profile.id)}
                />
              )}

              {activeTab === "audit" && isPlatformOwner && (
                <AuditLogSection
                  onRollbackComplete={() => window.location.reload()}
                />
              )}
            </ErrorBoundary>
          )}
        </main>
      </div>

      {activeShop && (
        <LinkModal
          open={linkModalOpen}
          editingLink={editingLink}
          appearance={activeShop.appearance}
          isTitleUnique={(title, excludeId) => {
            const normalized = title.trim().toLowerCase();
            if (!normalized) return false;
            return !activeShop.links.some(
              (link) =>
                link.id !== excludeId &&
                link.title.trim().toLowerCase() === normalized
            );
          }}
          onSave={handleSaveLink}
          onClose={() => {
            setLinkModalOpen(false);
            setEditingLink(null);
          }}
        />
      )}

      {isPlatformOwner && (
        <CreateShopModal
          open={createShopOpen}
          onClose={() => setCreateShopOpen(false)}
          onCreate={handleCreateShop}
        />
      )}
    </div>
  );
}
