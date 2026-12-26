"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { PLATFORM_BRANDING } from "@/lib/branding";
import { createClient } from "@/utils/supabase/client";
import {
  getCanonicalSiteUrl,
  getSupabasePublicConfig,
} from "@/utils/supabase/config";
import { SafeImage } from "@/components/ui/SafeImage";

function formatAuthErrorMessage(message: string, code?: string): {
  text: string;
  needsEmailConfirmation: boolean;
} {
  const lowerMsg = message.toLowerCase();
  const lowerCode = (code ?? "").toLowerCase();

  if (
    lowerCode === "email_not_confirmed" ||
    lowerMsg.includes("email not confirmed")
  ) {
    return {
      text: "Authentication failed: Your email address has not been confirmed yet. Check your inbox or resend the confirmation email below.",
      needsEmailConfirmation: true,
    };
  }

  if (
    lowerCode === "invalid_credentials" ||
    lowerMsg.includes("invalid login credentials")
  ) {
    return {
      text: "Invalid login credentials: The email or password is incorrect, or this account does not exist in the connected Supabase project.",
      needsEmailConfirmation: false,
    };
  }

  return {
    text: `Authentication error: ${message}`,
    needsEmailConfirmation: false,
  };
}

function LoginFormContent() {
  const searchParams = useSearchParams();

  const [authMethod, setAuthMethod] = useState<"password" | "otp">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isConfigured = Boolean(getSupabasePublicConfig());

  useEffect(() => {
    const errParam = searchParams.get("error");
    const resetParam = searchParams.get("reset");
    if (errParam === "unauthorized") {
      setError(
        `Authorization denied: Your account signed in, but it does not have Platform Owner or Shop Admin privileges on ${PLATFORM_BRANDING.name}.`
      );
    } else if (errParam === "db_error") {
      setError(
        "Signed in to Supabase Auth, but the admin authorization table could not be queried. Verify database migrations (001, 002, 005) and RLS policies are applied."
      );
    } else if (errParam === "config") {
      setError(
        "Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)."
      );
    } else if (errParam === "auth_callback") {
      setError(
        "The authentication or password reset link is invalid or has expired. Please try again."
      );
    }

    if (resetParam === "success") {
      setNotice("Your password has been updated. Sign in with your new password.");
    }
  }, [searchParams]);

  const handleResendConfirmation = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setResending(true);
    setError("");
    try {
      const supabase = createClient();
      const siteUrl = getCanonicalSiteUrl(window.location.origin);
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: {
          emailRedirectTo: `${siteUrl}/auth/callback?next=/admin`,
        },
      });
      if (resendErr) {
        setError(`Could not resend confirmation email: ${resendErr.message}`);
      } else {
        setNeedsConfirmation(false);
        setNotice(
          `Confirmation email sent to ${normalizedEmail}. Verify your inbox, then sign in.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend confirmation email."
      );
    } finally {
      setResending(false);
    }
  };

  const checkAuthRateLimit = async (
    action: "login_password" | "login_otp_send" | "login_otp_verify",
    subject: string
  ): Promise<boolean> => {
    try {
      const res = await fetch("/api/auth/rate-limit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, subject }),
      });
      if (res.status === 429) {
        const payload = (await res.json()) as { error?: string };
        setError(
          payload.error ||
            "Too many authentication attempts. Please wait before trying again."
        );
        return false;
      }
      return true;
    } catch {
      return true;
    }
  };

  const verifyAdminRoleAndProceed = async (
    supabase: ReturnType<typeof createClient>,
    user: { id: string; email_confirmed_at?: string | null },
    normalizedEmail: string
  ): Promise<boolean> => {
    let { data: adminRow, error: adminErr } = await supabase
      .from("admin_users")
      .select("user_id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!adminErr && !adminRow && user.email_confirmed_at) {
      const { data: claimed, error: claimErr } = await supabase.rpc(
        "claim_shop_admin_access"
      );
      if (!claimErr && claimed) {
        const retry = await supabase
          .from("admin_users")
          .select("user_id, role")
          .eq("user_id", user.id)
          .maybeSingle();
        adminRow = retry.data;
        adminErr = retry.error;
      }
    }

    if (adminErr) {
      await supabase.auth.signOut();
      setError(
        `Signed in to Supabase Auth, but admin authorization check failed (${adminErr.message}). Verify database migrations and RLS policies are applied.`
      );
      return false;
    }

    if (
      !adminRow ||
      (adminRow.role !== "platform_owner" && adminRow.role !== "shop_admin")
    ) {
      await supabase.auth.signOut();
      setError(
        `Authorization denied: "${normalizedEmail}" authenticated successfully, but lacks Platform Owner or Shop Admin privileges on ${PLATFORM_BRANDING.name}.`
      );
      return false;
    }

    window.location.assign("/admin");
    return true;
  };

  const handleSendOtp = async () => {
    setError("");
    setNotice("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Please enter your administrator email address.");
      return;
    }
    if (!(await checkAuthRateLimit("login_otp_send", normalizedEmail))) {
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: otpErr } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: {
          shouldCreateUser: false,
        },
      });
      if (otpErr) {
        setError(`Could not send OTP: ${otpErr.message}`);
      } else {
        setOtpSent(true);
        setNotice(
          `A 6-digit one-time login code has been sent to ${normalizedEmail}.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setNeedsConfirmation(false);

    if (!isConfigured) {
      setError(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)."
      );
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (authMethod === "otp") {
      if (!otpSent) {
        await handleSendOtp();
        return;
      }
      const token = otpCode.trim();
      if (!normalizedEmail || token.length < 6) {
        setError("Enter your email and the 6-digit OTP code.");
        return;
      }
      if (!(await checkAuthRateLimit("login_otp_verify", normalizedEmail))) {
        return;
      }
      setLoading(true);
      try {
        const supabase = createClient();
        const { data, error: verifyErr } = await supabase.auth.verifyOtp({
          email: normalizedEmail,
          token,
          type: "email",
        });
        if (verifyErr || !data.user || !data.session) {
          setError(verifyErr?.message || "Invalid or expired OTP code.");
          setLoading(false);
          return;
        }
        const ok = await verifyAdminRoleAndProceed(
          supabase,
          data.user,
          normalizedEmail
        );
        if (!ok) setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "OTP verification failed.");
        setLoading(false);
      }
      return;
    }

    if (!normalizedEmail || !password) {
      setError("Please enter both your administrator email and password.");
      return;
    }

    if (!(await checkAuthRateLimit("login_password", normalizedEmail))) {
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      if (signInError || !data.user || !data.session) {
        const formatted = formatAuthErrorMessage(
          signInError?.message || "Invalid email or password.",
          signInError?.code
        );
        setError(formatted.text);
        setNeedsConfirmation(formatted.needsEmailConfirmation);
        setLoading(false);
        return;
      }

      const ok = await verifyAdminRoleAndProceed(
        supabase,
        data.user,
        normalizedEmail
      );
      if (!ok) setLoading(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative z-10 w-full max-w-md"
      >
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {PLATFORM_BRANDING.name}</span>
        </Link>

        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-7 sm:p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-indigo-500/30 bg-slate-950">
              <SafeImage
                src={PLATFORM_BRANDING.logoPath}
                alt={PLATFORM_BRANDING.name}
                className="h-full w-full object-cover"
                fallbackText="OS"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                {PLATFORM_BRANDING.name}
              </h1>
              <p className="text-xs text-slate-400">
                {PLATFORM_BRANDING.identity} · Admin Sign In
              </p>
            </div>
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
              className="mt-5 space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
              {needsConfirmation && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={() => void handleResendConfirmation()}
                  className="ml-6 inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer"
                >
                  {resending && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>
                    {resending
                      ? "Sending confirmation..."
                      : "Resend confirmation email"}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMethod("password");
                setError("");
                setNotice("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                authMethod === "password"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Password + TOTP
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod("otp");
                setError("");
                setNotice("");
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                authMethod === "otp"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Email OTP + TOTP
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Administrator Email
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={PLATFORM_BRANDING.supportEmail}
                  autoComplete="email"
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all"
                />
              </div>
            </div>

            {authMethod === "password" ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-sm font-medium text-slate-200"
                  >
                    Password
                  </label>
                  <Link
                    href="/admin/forgot-password"
                    className="text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-10 pr-11 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-200 transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ) : (
              otpSent && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="admin-otp"
                      className="block text-sm font-medium text-slate-200"
                    >
                      6-Digit Email OTP
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleSendOtp()}
                      disabled={loading}
                      className="text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  </div>
                  <input
                    id="admin-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="123456"
                    autoComplete="one-time-code"
                    required
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 px-4 text-center text-lg tracking-[0.35em] font-mono text-white placeholder-slate-600 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all"
                  />
                </div>
              )
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-60 transition-all cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {loading
                  ? "Please wait..."
                  : authMethod === "otp"
                  ? otpSent
                    ? "Verify Email OTP"
                    : "Send Email OTP"
                  : "Sign In"}
              </span>
            </button>
          </form>

          <p className="mt-6 border-t border-slate-800 pt-4 text-center text-xs text-slate-500">
            {PLATFORM_BRANDING.name} — {PLATFORM_BRANDING.tagline} Protected by
            Supabase Auth &amp; Row Level Security.
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
          Loading sign-in...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
