"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { PLATFORM_BRANDING } from "@/lib/branding";

export default function AdminMfaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string>("");
  const [secret, setSecret] = useState<string>("");
  const [isEnrollment, setIsEnrollment] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    let active = true;
    async function initMfa() {
      try {
        const supabase = createClient();
        const { data: factorsData, error: factorsErr } =
          await supabase.auth.mfa.listFactors();

        if (!active) return;

        if (factorsErr) {
          setError(`Failed to load MFA factors: ${factorsErr.message}`);
          setLoading(false);
          return;
        }

        const verifiedTotp = factorsData?.totp?.find(
          (f) => f.status === "verified"
        );

        if (verifiedTotp) {
          setFactorId(verifiedTotp.id);
          setIsEnrollment(false);
          setLoading(false);
          return;
        }

        // Remove any stale unverified TOTP factors before enrolling a fresh one
        const unverified = factorsData?.all?.filter(
          (f) => f.factor_type === "totp" && f.status === "unverified"
        );
        if (unverified && unverified.length > 0) {
          for (const f of unverified) {
            await supabase.auth.mfa.unenroll({ factorId: f.id });
          }
        }

        const { data: enrollData, error: enrollErr } =
          await supabase.auth.mfa.enroll({
            factorType: "totp",
            friendlyName: `${PLATFORM_BRANDING.name} Admin`,
          });

        if (!active) return;

        if (enrollErr || !enrollData) {
          setError(
            enrollErr?.message || "Could not initialize TOTP enrollment."
          );
          setLoading(false);
          return;
        }

        setFactorId(enrollData.id);
        setQrCode(enrollData.totp.qr_code);
        setSecret(enrollData.totp.secret);
        setIsEnrollment(true);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to initialize TOTP."
        );
        setLoading(false);
      }
    }

    void initMfa();
    return () => {
      active = false;
    };
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    const cleanCode = code.replace(/\s+/g, "");
    if (!factorId || cleanCode.length !== 6) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    try {
      const rlRes = await fetch("/api/auth/rate-limit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mfa_totp_verify",
          subject: factorId,
        }),
      });
      if (rlRes.status === 429) {
        const payload = (await rlRes.json()) as { error?: string };
        setError(
          payload.error ||
            "Too many TOTP attempts. Please wait before trying again."
        );
        return;
      }
    } catch {
      // Continue if rate-limit probe fails transiently
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: challengeData, error: challengeErr } =
        await supabase.auth.mfa.challenge({ factorId });

      if (challengeErr || !challengeData) {
        setError(challengeErr?.message || "Failed to create TOTP challenge.");
        setSubmitting(false);
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: cleanCode,
      });

      if (verifyErr) {
        setError(`Invalid TOTP code: ${verifyErr.message}`);
        setSubmitting(false);
        return;
      }

      setNotice("TOTP verified. Redirecting to Admin Console...");
      window.location.assign("/admin");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "TOTP verification failed."
      );
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 p-7 sm:p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                Admin TOTP Verification
              </h1>
              <p className="text-xs text-slate-400">
                {isEnrollment
                  ? "Enroll your authenticator app"
                  : "Enter your 6-digit authenticator code"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        {notice && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <p>{notice}</p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            <span>Checking TOTP authenticator status...</span>
          </div>
        ) : (
          <form onSubmit={handleVerify} className="mt-6 space-y-5">
            {isEnrollment && qrCode && (
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center space-y-3">
                <p className="text-xs text-slate-300">
                  Scan this QR code with Google Authenticator, Authy, or
                  1Password:
                </p>
                <div className="mx-auto inline-block rounded-xl bg-white p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="TOTP QR Code"
                    className="h-40 w-40"
                  />
                </div>
                {secret && (
                  <div className="text-[11px] text-slate-400">
                    <span className="block mb-1">Manual setup key:</span>
                    <code className="select-all rounded bg-slate-900 px-2 py-1 font-mono text-indigo-300 border border-slate-800">
                      {secret}
                    </code>
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="totp-code"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                6-Digit TOTP Code
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <KeyRound className="h-4 w-4" />
                </div>
                <input
                  id="totp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-10 pr-4 text-center text-lg tracking-[0.4em] font-mono text-white placeholder-slate-600 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || code.length !== 6}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-60 transition-all cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? "Verifying..."
                  : isEnrollment
                  ? "Activate & Enter Admin Console"
                  : "Verify & Continue"}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
