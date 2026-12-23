// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT

export type BulkResult = { ok: boolean; error?: string | null };

/**
 * Requests in series, so one failure never hides the rest. Returns what failed
 * for a retry, with the error of the first one, or null when the table went away (another server or module).
 */
export async function runBulk<Row>(rows: readonly Row[], request: (row: Row) => Promise<BulkResult>, alive: () => boolean) {
  const failed: Row[] = [];
  let error = "";
  for (const row of rows) {
    if (!alive()) return null;
    const result = await request(row).catch((cause: unknown): BulkResult => ({ ok: false, error: cause instanceof Error ? cause.message : String(cause) }));
    if (result.ok) continue;
    if (!failed.length) error = result.error ?? "";
    failed.push(row);
  }
  return alive() ? { done: rows.length - failed.length, failed, error } : null;
}

/**
 * Keeps the previous object of every row whose content did not change, so a
 * refresh repaints only the rows that did.
 */
export function reuseRows<Row>(previous: Row[], next: Row[], key: (row: Row) => string): Row[] {
  if (previous === next) return previous;
  let known: Map<string, Row> | null = null;
  const rows = next.map((row, index) => {
    if (Object.is(previous[index], row)) return row;
    known ??= new Map(previous.map((old) => [key(old), old]));
    const old = known.get(key(row));
    return old !== undefined && same(old, row) ? old : row;
  });
  return rows.length === previous.length && rows.every((row, index) => Object.is(row, previous[index])) ? previous : rows;
}
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>, right = b as Record<string, unknown>, keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((field) => Object.hasOwn(right, field) && same(left[field], right[field]));
}
