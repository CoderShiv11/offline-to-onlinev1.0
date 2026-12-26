import { NextRequest, NextResponse } from "next/server";
import { createPublicClient } from "@/utils/supabase/server";
import { getSupabasePublicConfig } from "@/utils/supabase/config";
import {
  RATE_LIMIT_POLICIES,
  buildRateLimitHeaders,
  checkCompoundingRateLimit,
  getClientIpFromHeaders,
} from "@/lib/rate-limit";
import { parseClickPayload } from "@/lib/validation";

const ipLinkCooldownMap = new Map<string, number>();
const LINK_COOLDOWN_MS = 1_000;

function checkLinkCooldown(ip: string, linkId: string): boolean {
  const now = Date.now();
  if (ipLinkCooldownMap.size > 4000) {
    ipLinkCooldownMap.clear();
  }
  const cooldownKey = `${ip}:${linkId}`;
  const lastClicked = ipLinkCooldownMap.get(cooldownKey) ?? 0;
  if (now - lastClicked < LINK_COOLDOWN_MS) {
    return false;
  }
  ipLinkCooldownMap.set(cooldownKey, now);
  return true;
}

export async function POST(request: NextRequest) {
  if (!getSupabasePublicConfig()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const MAX_BODY_BYTES = 1024;
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  let body: { linkId?: unknown };
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
    body = JSON.parse(rawText) as { linkId?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = parseClickPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const linkId = parsed.linkId;

  const ip = getClientIpFromHeaders(request.headers);
  const rateLimit = checkCompoundingRateLimit(
    ip,
    RATE_LIMIT_POLICIES.publicClicks
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit exceeded. Try again in ${rateLimit.retryAfterSeconds}s.`,
      },
      { status: 429, headers: buildRateLimitHeaders(rateLimit) }
    );
  }

  if (!checkLinkCooldown(ip, linkId)) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: buildRateLimitHeaders(rateLimit) }
    );
  }

  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc("record_link_click", {
      p_link_id: linkId,
    });

    if (error) {
      console.error("record_link_click RPC failed:", error.code, error.message);
      return NextResponse.json(
        { error: "Failed to record click." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Link is inactive or does not exist." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/clicks error:", err);
    return NextResponse.json(
      { error: "Failed to process click." },
      { status: 500 }
    );
  }
}
