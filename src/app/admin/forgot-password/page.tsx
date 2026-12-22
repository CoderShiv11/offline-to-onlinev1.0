"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import {
  getCanonicalSiteUrl,
  getSupabasePublicConfig,
} from "@/utils/supabase/config";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSent(false);

    if (!getSupabasePublicConfig()) {
      setError(
        "Supabase environment variables are not configured. Contact your administrator."
      );
      return;
    }

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your admin email address.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const siteUrl = getCanonicalSiteUrl(window.location.origin);
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        trimmed,
        {
          redirectTo: `${siteUrl}/auth/callback?next=/admin/reset-password`,
        }
      );

      if (resetErr) {
        // Log internally without exposing account existence or raw auth errors to the client
        console.error("Password reset request failed:", resetErr.message);
      }
      setSent(true);
    } catch (err) {
      console.error(
        "Password reset unexpected error:",
        err instanceof Error ? err.message : "Unknown error"
      );
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Link
          href="/admin/login"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Admin Sign In</span>
        </Link>

        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-7 sm:p-8 shadow-2xl">
          <h1 className="text-xl font-bold text-white">Reset Admin Password</h1>
          <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
            Enter your registered admin email address. We will send you a secure
            link to reset your password.
          </p>

          {sent ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 leading-relaxed">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">Reset email sent</p>
                  <p className="mt-1">
                    If an account exists for <strong>{email}</strong>, check
                    your inbox and click the password reset link.
                  </p>
                </div>
              </div>
              <Link
                href="/admin/login"
                className="block w-full rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-center text-sm font-semibold text-white hover:bg-slate-700 transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Admin Email
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@otosolutions.in"
                    required
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {loading ? "Sending Reset Link..." : "Send Reset Link"}
                </span>
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
