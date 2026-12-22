// SPDX-License-Identifier: AGPL-3.0-only
import { isStatusDotCell, isUsageBarCell } from "./helpers";
import type { DataTableColumnConfig, DataTableI18n, DataTableValueBadgeConfig, RowData } from "./types";

/** The text a cell shows, so exports never reveal more than the table does. */
export function cellText(value: unknown, badges: Map<string, DataTableValueBadgeConfig>, i18n: DataTableI18n): string {
  if (isUsageBarCell(value) || isStatusDotCell(value)) return String(value.label ?? "");
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "boolean") return value ? i18n.boolTrue : i18n.boolFalse;
  if (value === null || value === undefined || typeof value === "object") return "";
  return typeof value === "string" ? badges.get(value)?.label ?? value : String(value);
}

export function rowsToCells(rows: RowData[], columns: DataTableColumnConfig[], badges: Map<string, DataTableValueBadgeConfig>, i18n: DataTableI18n): string[][] {
  const shown = columns.filter((column) => !column.actionId);
  return [shown.map((column) => column.header), ...rows.map((row) => shown.map((column) => cellText(row[column.accessorKey], badges, i18n)))];
}

export const toClipboardText = (cells: string[][]) => cells.map((line) => line.map((cell) => cell.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");

/** Spreadsheets run cells that start with these characters as formulas. */
const csvCell = (text: string) => {
  const safe = /^[=+\-@\t\r]/.test(text) && !/^[+-]?\d+([.,]\d+)?$/.test(text) ? `'${text}` : text;
  return /[",;\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const toCsv = (cells: string[][]) => `\uFEFF${cells.map((line) => line.map(csvCell).join(",")).join("\r\n")}`;

export function downloadCsv(name: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
