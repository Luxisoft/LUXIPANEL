// SPDX-License-Identifier: AGPL-3.0-only
/**
 * One flow for every bulk action: a single confirmation, requests in series,
 * one refresh and one summary. Failed rows stay selected so they can be retried,
 * and the run stops when the user switches server.
 */
import { resolveTargetScope, scopeHeaders } from "/scripts/extracted/lib/api-client.js?v=20260506a";
import { openConfirm } from "/scripts/extracted/lib/confirm.js?v=3";
import { showToast } from "/scripts/extracted/lib/toast.js";

type Row = Record<string, any>;
/** `detail` of DATATABLE_EVENTS.QUICK_ACTION. */
export type BulkDetail = {
  tableId: string;
  actionId: string;
  rows: Row[];
  label: string;
  danger?: boolean;
  messages: { bulkConfirm: string; bulkIrreversible: string; bulkResult: string; bulkNotApplicable: string };
  keepSelected?: (rows: Row[]) => void;
};
type BulkResult = { ok: boolean; error?: string | null; data?: unknown };

const running = new Set<string>();
const format = (text: string, values: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));
const identity = () => JSON.stringify([resolveTargetScope(), scopeHeaders()["X-Bridge-Session-Id"]]);

export async function runBulkAction(detail: BulkDetail, options: {
  /** Rows the action makes sense for; the others are left out. */
  applies?: (row: Row) => boolean;
  name: (row: Row) => string;
  /** Extra warning shown in the confirmation. */
  warning?: string;
  request: (row: Row) => Promise<BulkResult>;
  /** Runs once at the end, with the successful results. */
  reload: (done: BulkResult[]) => unknown;
}): Promise<void> {
  if (running.has(detail.tableId)) return;
  running.add(detail.tableId);
  try {
    const rows = detail.rows.filter((row) => options.applies?.(row) ?? true);
    const { messages } = detail;
    if (!rows.length) { showToast(messages.bulkNotApplicable, false); return; }
    const scope = identity();
    const names = rows.slice(0, 5).map(options.name).join(", ") + (rows.length > 5 ? "…" : "");
    const message = [
      format(messages.bulkConfirm, { action: detail.label, count: rows.length, names }),
      options.warning,
      detail.danger ? messages.bulkIrreversible : "",
    ].filter(Boolean).join(" ");
    if (!await openConfirm(message, { title: detail.label, confirmText: detail.label, variant: detail.danger ? "danger" : "default" })) return;
    const done: BulkResult[] = [], failed: Row[] = [];
    let error = "";
    for (const row of rows) {
      if (identity() !== scope) return;
      const result = await options.request(row).catch((reason: unknown): BulkResult => ({ ok: false, error: reason instanceof Error ? reason.message : String(reason) }));
      if (result.ok) done.push(result);
      else { failed.push(row); error ||= `${options.name(row)}: ${result.error ?? ""}`.replace(/: $/, ""); }
    }
    if (identity() !== scope) return;
    detail.keepSelected?.(failed);
    showToast([format(messages.bulkResult, { action: detail.label, done: done.length, total: rows.length }), error].filter(Boolean).join(" "), !failed.length);
    await options.reload(done);
  } finally {
    running.delete(detail.tableId);
  }
}
