"use client";

import React, { useRef } from "react";
import { Check, Palette, Sparkles, Upload } from "lucide-react";
import {
  AnimationStyle,
  AppearanceSettings,
  BackgroundType,
  ButtonRadius,
  ButtonShadow,
  FontStyle,
  LinkItem,
  ProfileShape,
  ShopProfile,
  ThemeId,
} from "@/types";
import { GRADIENT_PRESETS, THEME_PRESETS } from "@/lib/themes";
import { readAndCompressImage } from "@/lib/imageUpload";
import { useToast } from "@/context/ToastContext";
import { LivePhonePreview } from "./LivePhonePreview";

interface AppearanceSectionProps {
  profile: ShopProfile;
  links: LinkItem[];
  appearance: AppearanceSettings;
  isPlatformOwner?: boolean;
  onUpdateAppearance: (partial: Partial<AppearanceSettings>) => void;
  onApplyPreset: (themeId: ThemeId) => void;
}

function ColorField({
  label,
  value,
  fallbackHex,
  onChange,
}: {
  label: string;
  value: string;
  fallbackHex: string;
  onChange: (val: string) => void;
}) {
  const pickerValue = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallbackHex;
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono text-slate-800 focus:border-indigo-500 focus:outline-none"
        />
      </div>
    </div>
  );
}

export function AppearanceSection({
  profile,
  links,
  appearance,
  isPlatformOwner = false,
  onUpdateAppearance,
  onApplyPreset,
}: AppearanceSectionProps) {
  const { showToast } = useToast();
  const bgFileRef = useRef<HTMLInputElement | null>(null);

  const handleBgUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImage(file, 1400, 0.8);
      onUpdateAppearance({
        backgroundType: "image",
        backgroundImage: dataUrl,
      });
      showToast("Background image updated", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not load image",
        "error"
      );
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        {/* 8 Preset Themes */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Curated Theme Presets
              </h2>
              <p className="text-xs text-slate-500">
                One-click themes crafted for your shop storefront, fully
                customizable below.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {THEME_PRESETS.map((preset) => {
              const active = appearance.themeId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onApplyPreset(preset.id);
                    showToast(`Applied "${preset.name}" theme`, "success");
                  }}
                  className={`relative flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex -space-x-1.5 shrink-0">
                    {preset.previewSwatches.map((swatch, idx) => (
                      <span
                        key={idx}
                        className="h-7 w-7 rounded-full border-2 border-white shadow-sm"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {preset.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {preset.description}
                    </p>
                  </div>
                  {active && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Background Customization */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Palette className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Background</h3>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "solid", label: "Solid Color" },
                { id: "gradient", label: "Gradient" },
                { id: "image", label: "Image" },
              ] as { id: BackgroundType; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateAppearance({ backgroundType: opt.id })}
                className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                  appearance.backgroundType === opt.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {appearance.backgroundType === "solid" && (
            <ColorField
              label="Background Color"
              value={appearance.backgroundColor}
              fallbackHex="#09090B"
              onChange={(val) => onUpdateAppearance({ backgroundColor: val })}
            />
          )}

          {appearance.backgroundType === "gradient" && (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Quick Gradients
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() =>
                        onUpdateAppearance({ backgroundGradient: g.value })
                      }
                      className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 text-left hover:border-indigo-400 transition-colors cursor-pointer"
                    >
                      <span
                        className="h-6 w-6 rounded-lg shrink-0 border border-black/10"
                        style={{ background: g.value }}
                      />
                      <span className="truncate text-xs font-medium text-slate-700">
                        {g.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Custom CSS Gradient
                </label>
                <input
                  type="text"
                  value={appearance.backgroundGradient}
                  onChange={(e) =>
                    onUpdateAppearance({ backgroundGradient: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-mono text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {appearance.backgroundType === "image" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Background Image URL or Upload
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={appearance.backgroundImage}
                    disabled={!isPlatformOwner}
                    onChange={(e) =>
                      onUpdateAppearance({ backgroundImage: e.target.value })
                    }
                    placeholder={
                      isPlatformOwner
                        ? "https://... or upload an image"
                        : "Managed by platform owner"
                    }
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {isPlatformOwner && (
                    <>
                      <input
                        ref={bgFileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleBgUpload(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => bgFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Image</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Dark Overlay Opacity</span>
                  <span>
                    {Math.round(appearance.backgroundOverlayOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.05}
                  value={appearance.backgroundOverlayOpacity}
                  onChange={(e) =>
                    onUpdateAppearance({
                      backgroundOverlayOpacity: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          )}
        </section>

        {/* Buttons, Colors & Typography */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Buttons, Colors &amp; Typography
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <ColorField
              label="Button Background"
              value={appearance.buttonBgColor}
              fallbackHex="#18181B"
              onChange={(val) => onUpdateAppearance({ buttonBgColor: val })}
            />
            <ColorField
              label="Button Text"
              value={appearance.buttonTextColor}
              fallbackHex="#F8FAFC"
              onChange={(val) => onUpdateAppearance({ buttonTextColor: val })}
            />
            <ColorField
              label="Button Border"
              value={appearance.buttonBorderColor}
              fallbackHex="#27272A"
              onChange={(val) => onUpdateAppearance({ buttonBorderColor: val })}
            />
            <ColorField
              label="Primary Text"
              value={appearance.textColor}
              fallbackHex="#F8FAFC"
              onChange={(val) => onUpdateAppearance({ textColor: val })}
            />
            <ColorField
              label="Secondary Text"
              value={appearance.mutedTextColor}
              fallbackHex="#94A3B8"
              onChange={(val) => onUpdateAppearance({ mutedTextColor: val })}
            />
            <ColorField
              label="Accent Color"
              value={appearance.accentColor}
              fallbackHex="#38BDF8"
              onChange={(val) => onUpdateAppearance({ accentColor: val })}
            />
          </div>

          <ColorField
            label="Profile Card Surface"
            value={appearance.cardBgColor}
            fallbackHex="#18181B"
            onChange={(val) => onUpdateAppearance({ cardBgColor: val })}
          />

          {/* Radius & Shadow */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Button Radius
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: "none", label: "0" },
                    { id: "sm", label: "SM" },
                    { id: "md", label: "MD" },
                    { id: "lg", label: "LG" },
                    { id: "full", label: "Pill" },
                  ] as { id: ButtonRadius; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ buttonRadius: item.id })
                    }
                    className={`rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      appearance.buttonRadius === item.id
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Button Shadow
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: "none", label: "None" },
                    { id: "soft", label: "Soft" },
                    { id: "medium", label: "Deep" },
                    { id: "glow", label: "Glow" },
                    { id: "hard", label: "Hard" },
                  ] as { id: ButtonShadow; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ buttonShadow: item.id })
                    }
                    className={`rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      appearance.buttonShadow === item.id
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Font, Avatar Shape, Animation */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Font Style
              </label>
              <select
                value={appearance.fontStyle}
                onChange={(e) =>
                  onUpdateAppearance({
                    fontStyle: e.target.value as FontStyle,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="jakarta">Plus Jakarta (Modern)</option>
                <option value="sans">Inter / System Sans</option>
                <option value="space">Space Grotesk (Tech)</option>
                <option value="playfair">Playfair Serif (Luxury)</option>
                <option value="mono">Monospace</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Profile Image Shape
              </label>
              <select
                value={appearance.profileShape}
                onChange={(e) =>
                  onUpdateAppearance({
                    profileShape: e.target.value as ProfileShape,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="circle">Circle</option>
                <option value="rounded">Rounded Square</option>
                <option value="square">Sharp Rounded</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Animation Style
              </label>
              <select
                value={appearance.animationStyle}
                onChange={(e) =>
                  onUpdateAppearance({
                    animationStyle: e.target.value as AnimationStyle,
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="slide">Smooth Slide Up</option>
                <option value="pop">Spring Pop</option>
                <option value="fade">Subtle Fade</option>
                <option value="none">Reduced / None</option>
              </select>
            </div>
          </div>
        </section>
      </div>

      {/* Live Preview */}
      <div className="xl:sticky xl:top-6 self-start">
        <LivePhonePreview
          profile={profile}
          links={links}
          appearance={appearance}
        />
      </div>
    </div>
  );
}
