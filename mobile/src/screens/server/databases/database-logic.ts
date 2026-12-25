// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
export type Engine = "mysql" | "postgresql";
export type EngineInfo = { type: Engine; label: string; installed: boolean; running: boolean; version?: string | null; flavor?: string };
export type DatabaseInfo = { name: string; tables?: number | null; sizeBytes?: number | null };
export type TableInfo = { name: string; rows: number | null; sizeBytes: number | null };
export type ColumnInfo = { name: string; dataType: string; nullable: boolean; key?: string | null; default?: string | null; isPrimaryKey?: boolean };
export type QueryResult = { columns: string[]; rows: (string | null)[][]; rowCount: number; total?: number; kind: "read" | "write"; affectedRows?: number | null; durationMs: number; truncated?: boolean };
export type RecordValues = Record<string, string | null>;
/** Table on screen; every record request names it. */
export type TableRef = { engine: Engine; database: string; table: string };

/** What can be installed for each engine that is not running. */
export const INSTALLABLE: Record<Engine, { id: "mariadb" | "postgresql"; label: string }> = { mysql: { id: "mariadb", label: "MariaDB" }, postgresql: { id: "postgresql", label: "PostgreSQL" } };
export const PAGE_SIZES = [10, 20, 50, 100];

export const formatBytes = (bytes?: number | null) => {
  if (bytes == null) return "—";
  let value = bytes, unit = 0;
  while (value >= 1024 && unit < 4) { value /= 1024; unit++; }
  return `${unit && value < 10 ? value.toFixed(1) : Math.round(value)} ${["B", "KB", "MB", "GB", "TB"][unit]}`;
};
export const queryOf = (values: Record<string, string | number>) => Object.entries(values).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join("&");
/** The server writes a missing value as the text NULL. */
export const cellValue = (value: string | null | undefined) => value === undefined || value === "NULL" ? null : value;
/** Original primary key of a row: the only thing that identifies it in an update or a deletion. */
export const whereOf = (row: (string | null)[], columns: string[], keys: string[]): RecordValues => Object.fromEntries(keys.map(key => [key, cellValue(row[columns.indexOf(key)])]));
/** Values the form opens with. A new record leaves out what the database fills in, until it is typed. */
export function recordValues(columns: ColumnInfo[], names: string[], row?: (string | null)[]): RecordValues {
  if (row) return Object.fromEntries(columns.map(column => [column.name, cellValue(row[names.indexOf(column.name)])]));
  return Object.fromEntries(columns.filter(column => column.default == null && column.nullable).map(column => [column.name, null]));
}
/** No tables means the whole database, so marking none is refused before this. */
export const exportTables = (all: string[], selected: string[]) => all.every(name => selected.includes(name)) ? [] : selected;
