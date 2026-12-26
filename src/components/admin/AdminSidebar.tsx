"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  Eye,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Loader2,
  LogOut,
  Palette,
  Plus,
  Settings,
  Store,
  X,
} from "lucide-react";
import { AdminRole, AdminTab, ShopProfile } from "@/types";
import { PLATFORM_BRANDING } from "@/lib/branding";
import { SafeImage } from "@/components/ui/SafeImage";

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  shops: ShopProfile[];
  activeShop: ShopProfile | null;
  onSelectShop: (shopId: string) => void;
  onOpenCreateShop?: () => void;
  role: AdminRole;
  adminEmail?: string;
  activeLinksCount: number;
  onLogout: () => void;
  loggingOut?: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "profile", label: "Shop Profile", icon: Store },
  { id: "links", label: "Manage Links", icon: Link2 },
  { id: "storefront", label: "Storefront Gallery", icon: ImageIcon },
  { id: "appearance", label: "Theme Studio", icon: Palette },
  { id: "preview", label: "Live View", icon: Eye },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "audit", label: "Audit & Rollback", icon: History },
];

export function AdminSidebar({
  activeTab,
  onSelectTab,
  shops,
  activeShop,
  onSelectShop,
  onOpenCreateShop,
  role,
  adminEmail,
  activeLinksCount,
  onLogout,
  loggingOut = false,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const isPlatformOwner = role === "platform_owner";
  const publicHref = activeShop?.username ? `/${activeShop.username}` : "/";

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white text-slate-900 border-r border-slate-200 shadow-sm">
      {/* Platform Owner Brand Header (OTOSolutions) */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
            <SafeImage
              src={PLATFORM_BRANDING.logoPath}
              alt={PLATFORM_BRANDING.name}
              className="h-full w-full object-cover"
              fallbackText="OS"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 tracking-tight">
              {PLATFORM_BRANDING.name}
            </p>
            <p
              className="truncate text-[10px] font-semibold text-indigo-600 uppercase tracking-widest"
              title={adminEmail}
            >
              {PLATFORM_BRANDING.identity}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Multi-Tenant Shop Selector */}
      <div className="px-4 py-4 border-b border-slate-100 bg-slate-50/60 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <Building2 className="h-3 w-3" />
            <span>{isPlatformOwner ? "Active Shop" : "Assigned Shop"}</span>
          </span>
          {isPlatformOwner && onOpenCreateShop && (
            <button
              type="button"
              onClick={() => {
                onOpenCreateShop();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>New Shop</span>
            </button>
          )}
        </div>

        {shops.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
            No shops created yet
          </div>
        ) : isPlatformOwner && shops.length > 1 ? (
          <select
            value={activeShop?.id ?? ""}
            onChange={(e) => onSelectShop(e.target.value)}
            aria-label="Select active shop"
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shopName || s.username} (/{s.username})
              </option>
            ))}
          </select>
        ) : activeShop ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
            <div className="h-7 w-7 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100">
              <SafeImage
                src={
                  activeShop.profileImage ||
                  PLATFORM_BRANDING.defaultShopImagePath
                }
                alt={activeShop.shopName}
                className="h-full w-full object-cover"
                fallbackText={activeShop.shopName || "SH"}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">
                {activeShop.shopName || "Untitled Shop"}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                /{activeShop.username}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 px-4 py-5 overflow-y-auto">
        <p className="px-3 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Shop Management
        </p>
        {NAV_ITEMS.filter(
          (item) =>
            (item.id !== "storefront" && item.id !== "audit") || isPlatformOwner
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const disabled = !activeShop && item.id !== "audit";
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive && !disabled
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-4 w-4 ${
                    isActive && !disabled ? "text-white" : "text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {item.id === "links" && activeShop && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-tight ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {activeLinksCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="border-t border-slate-100 p-4 space-y-2">
        <div className="px-2 pb-1">
          <p className="truncate text-[11px] font-medium text-slate-500">
            {adminEmail}
          </p>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">
            {isPlatformOwner ? "Platform Owner" : "Shop Administrator"}
          </p>
        </div>

        <Link
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:border-slate-400 hover:bg-slate-50 transition-all shadow-sm"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>{activeShop ? "View Shop Page" : "Platform Directory"}</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-md px-3.5 py-2.5 text-xs font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
        >
          {loggingOut ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LogOut className="h-3.5 w-3.5" />
          )}
          <span>{loggingOut ? "Signing Out..." : "Sign Out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl transition-transform animate-in slide-in-from-left duration-300">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}
