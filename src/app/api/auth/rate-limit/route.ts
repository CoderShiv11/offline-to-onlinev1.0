import { NextRequest, NextResponse } from "next/server";
import {
  RATE_LIMIT_POLICIES,
  buildRateLimitHeaders,
  checkCompoundingRateLimit,
  getClientIpFromHeaders,
} from "@/lib/rate-limit";
import { isAdminSurfaceEnabled } from "@/lib/app-mode";

const ALLOWED_ACTIONS = new Set([
  "login_password",
  "login_otp_send",
  "login_otp_verify",
  "mfa_totp_verify",
  "forgot_password",
]);

export async function POST(request: NextRequest) {
  if (!isAdminSurfaceEnabled()) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  let action = "login_password";
  let subject = "";

  try {
    const body = (await request.json()) as {
      action?: unknown;
      subject?: unknown;
    };
    if (typeof body.action === "string" && ALLOWED_ACTIONS.has(body.action)) {
      action = body.action;
    }
    if (typeof body.subject === "string") {
      subject = body.subject.trim().toLowerCase().slice(0, 120);
    }
  } catch {
    // Use defaults
  }

  const ip = getClientIpFromHeaders(request.headers);
  const key = subject ? `${action}:${ip}:${subject}` : `${action}:${ip}`;
  const result = checkCompoundingRateLimit(
    key,
    RATE_LIMIT_POLICIES.authStrict
  );
  const headers = buildRateLimitHeaders(result);

  if (!result.allowed) {
    return NextResponse.json(
      {
        allowed: false,
        error: `Too many authentication attempts (strike ${result.strikes}). Try again in ${result.retryAfterSeconds}s.`,
        retryAfterSeconds: result.retryAfterSeconds,
        strikes: result.strikes,
      },
      { status: 429, headers }
    );
  }

  return NextResponse.json(
    {
      allowed: true,
      remaining: result.remaining,
    },
    { headers }
  );
}
