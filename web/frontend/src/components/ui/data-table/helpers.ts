// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { fmtBytes } from "@/lib/format";
import { formatMessage } from "@/i18n/client";
import type {
  DataTableColumnConfig,
  RowData,
  StatusDotCell,
  UsageBarCell,
} from "./types";

export function isUsageBarCell(v: unknown): v is UsageBarCell {
  return !!v && typeof v === "object" && (v as { __cell?: unknown }).__cell === "usagebar";
}

export function isStatusDotCell(v: unknown): v is StatusDotCell {
  return !!v && typeof v === "object" && (v as { __cell?: unknown }).__cell === "statusdot";
}

// Interpolación {clave}: alias del canónico `formatMessage` (T-08).
export const dtFormat = formatMessage;

export function formatColumnTotal(sum: number, format: DataTableColumnConfig["totalFormat"]): string {
  if (format === "bytes") {
    return fmtBytes(sum, { decimals: "trim2" });
  }
  if (format === "integer") return Math.round(sum).toLocaleString();
  return sum.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function normalizeFilterValue(raw: unknown): string {
  if (Array.isArray(raw)) return raw.map((item) => String(item ?? "")).join(" ").toLowerCase();
  if (raw === null || raw === undefined) return "";
  return String(raw).toLowerCase();
}

// Columnas centinela fijas: selección a la izquierda, acciones a la derecha.
// El orden de columnas de datos vive ENTRE ellas; estos helpers lo separan y
// lo reenvuelven sin re-teclear los ids centinela en cada sitio.
export function dataColumnIds(order: string[]): string[] {
  return order.filter((id) => id !== "_select" && id !== "_actions");
}

export function withSentinels(ids: string[]): string[] {
  return ["_select", ...ids];
}

/** Structural equality of plain cell data. React nodes, functions and class instances compare by reference. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  const proto = Object.getPrototypeOf(a);
  if ((proto !== Object.prototype && proto !== null) || Object.getPrototypeOf(b) !== proto || "$$typeof" in a) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length
    && keys.every((key) => Object.hasOwn(b, key) && sameValue((a as RowData)[key], (b as RowData)[key]));
}

/** Declared identity of a row; `_rowKey` wins when `id` can change between reads. */
export function rowKeyOf(row: RowData): string {
  return String(row._rowKey ?? row.id ?? row._id ?? row.name ?? row.address ?? row.username ?? row.number ?? "");
}

/**
 * Merge a refreshed dataset into the visible one: unchanged rows keep their
 * object identity, so only added, edited and removed records are touched.
 * Returns `prev` itself when nothing changed.
 */
export function reconcileRows(prev: RowData[], next: RowData[]): RowData[] {
  if (prev === next) return prev;
  const byKey = new Map<string, RowData | null>();
  // Repeated keys identify nobody: those rows only match at the same position.
  for (const row of prev) { const key = rowKeyOf(row); byKey.set(key, byKey.has(key) ? null : row); }
  const used = new Set<RowData>();
  const merged = next.map((row, index) => {
    const key = rowKeyOf(row), previous = (key ? byKey.get(key) : null) ?? prev[index];
    if (!previous || used.has(previous) || !sameValue(previous, row)) return row;
    used.add(previous);
    return previous;
  });
  return merged.length === prev.length && merged.every((row, index) => row === prev[index]) ? prev : merged;
}
