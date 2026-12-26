"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import type { AdminAuditLogRow } from "@/lib/audit-log";
import { getAuditLogsAction, rollbackAuditAction } from "@/app/actions/admin";
import { useToast } from "@/context/ToastContext";

interface AuditLogSectionProps {
  onRollbackComplete?: () => void;
}

const ROLLBACKABLE_RESOURCES = new Set(["profile", "appearance"]);

export function AuditLogSection({ onRollbackComplete }: AuditLogSectionProps) {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AdminAuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await getAuditLogsAction(75);
    if (res.ok) {
      setLogs(res.data);
    } else {
      setError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleRollback = async (log: AdminAuditLogRow) => {
    setRollingBackId(log.id);
    const res = await rollbackAuditAction(log.id);
    setRollingBackId(null);

    if (!res.ok) {
      showToast(res.error, "error");
      return;
    }

    showToast(res.notice || "Configuration rolled back.", "success");
    await loadLogs();
    onRollbackComplete?.();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Immutable Admin Audit Log &amp; Config Rollback
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every admin mutation is recorded with actor, IP, and before/after
              state. Safe config rollbacks are available for shop profiles and
              appearance themes.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadLogs()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 flex items-center justify-center gap-2.5 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          <span>Loading audit trail...</span>
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No admin audit events recorded yet.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Resource</th>
                  <th className="px-4 py-3 font-semibold">IP Address</th>
                  <th className="px-4 py-3 font-semibold text-right">
                    Rollback
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const canRollback =
                    Boolean(log.beforeState) &&
                    ROLLBACKABLE_RESOURCES.has(log.resourceType) &&
                    log.action !== "delete_shop";

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {log.actorEmail || "System"}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {log.actorRole}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-indigo-700">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <span className="font-medium">{log.resourceType}</span>
                        {log.resourceId && (
                          <span className="block font-mono text-[10px] text-slate-400 truncate max-w-[160px]">
                            {log.resourceId}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {log.ipAddress || "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canRollback ? (
                          <button
                            type="button"
                            disabled={rollingBackId === log.id}
                            onClick={() => void handleRollback(log)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                          >
                            {rollingBackId === log.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}
                            <span>Rollback</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
