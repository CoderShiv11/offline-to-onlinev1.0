import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/utils/supabase/server";
import { getClientIpFromHeaders } from "@/lib/rate-limit";
import type { AdminRole } from "@/types";

export interface AdminAuditEntryInput {
  supabase?: SupabaseClient;
  actorUserId?: string | null;
  actorEmail?: string;
  actorRole?: AdminRole | string;
  action: string;
  resourceType:
    | "profile"
    | "appearance"
    | "link"
    | "media"
    | "shop_admin"
    | "auth"
    | "rollback";
  resourceId?: string | null;
  profileId?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
}

export interface AdminAuditLogRow {
  id: string;
  actorUserId: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  profileId: string | null;
  ipAddress: string;
  userAgent: string;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export async function logAdminAction(
  entry: AdminAuditEntryInput
): Promise<void> {
  try {
    let ipAddress = "";
    let userAgent = "";
    try {
      const hdrs = await headers();
      ipAddress = getClientIpFromHeaders(hdrs);
      userAgent = (hdrs.get("user-agent") ?? "").slice(0, 300);
    } catch {
      // Outside request context
    }

    const client = createServiceRoleClient() ?? entry.supabase;
    if (!client) return;

    const { error } = await client.from("admin_audit_logs").insert({
      actor_user_id: entry.actorUserId ?? null,
      actor_email: entry.actorEmail ?? "",
      actor_role: entry.actorRole ?? "",
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId ?? null,
      profile_id: entry.profileId ?? null,
      ip_address: ipAddress,
      user_agent: userAgent,
      before_state: entry.beforeState ?? null,
      after_state: entry.afterState ?? null,
      metadata: entry.metadata ?? {},
    });

    if (error) {
      console.error("Failed to write admin_audit_logs:", error.message);
    }
  } catch (err) {
    console.error("Admin audit log error:", err);
  }
}
