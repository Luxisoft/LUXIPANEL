// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import { emptySchedule, readSchedule, scheduleExpression, type ScheduleDraft } from "../../../components/server/schedule-logic";
import { nativeText as t } from "../../../i18n/native-text";
import type { BadgeTone } from "../../../components/ui/StatusBadge";

export type DbSelection = { engine: string; name: string };
export type DbGroup = { type: string; label: string; installed: boolean; running: boolean; databases: string[]; error?: boolean };
export type SavedSources = { fullServer?: boolean; includeDatabases?: boolean; databaseSelections?: DbSelection[] | null; includeMail?: boolean; includePanelConfig?: boolean; includePaths?: string[] | null };
export type Backup = { id: number; label: string; provider: string; status: string; destination?: string | null; sizeBytes?: number | null; startedAt?: string | null; createdAt?: string | null; completedAt?: string | null; error?: string | null };
export type BackupList = { items: Backup[]; meta: { total?: number; lastSuccessAt?: string | null; localCount?: number } };
export type Schedule = SavedSources & { id: number; name: string; schedule: string; enabled: boolean; provider?: string; storageId?: string | number | null; retainCount?: number };
export type Storage = { id: number | string; name?: string; provider?: string; bucket?: string; prefix?: string | null };

export const ENGINES_DOWN = (group: DbGroup) => !group.installed || !group.running;
export const sameDb = (a: DbSelection) => (b: DbSelection) => a.engine === b.engine && a.name === b.name;

export type SourcesDraft = { full: boolean; databases: boolean; pick: boolean; selected: DbSelection[]; mail: boolean; panel: boolean; paths: string[] };
export const sourcesDraft = (saved: SavedSources = { includeDatabases: true, includePanelConfig: true }): SourcesDraft => ({
  full: !!saved.fullServer, databases: !!saved.includeDatabases, pick: !!saved.databaseSelections?.length, selected: saved.databaseSelections ?? [],
  mail: !!saved.includeMail, panel: !!saved.includePanelConfig, paths: saved.includePaths ?? [],
});
export const isPicking = (draft: SourcesDraft) => !draft.full && draft.databases && draft.pick;
/** Chosen databases that a reachable engine no longer has. */
export const missingDatabases = (draft: SourcesDraft, groups: DbGroup[] | null) => draft.selected.filter(database => {
  const group = groups?.find(item => item.type === database.engine);
  return !!group && !ENGINES_DOWN(group) && !group.error && !group.databases.includes(database.name);
});
/**
 * What the request says about the content. The server reads an empty selection
 * as "every database", so choosing them without marking any is refused here.
 */
export function sourcesBody(draft: SourcesDraft, groups: DbGroup[] | null) {
  if (draft.full) return { fullServer: true };
  if (isPicking(draft)) {
    if (!draft.selected.length) throw new Error(t("Marca al menos una base de datos."));
    if (missingDatabases(draft, groups).length) throw new Error(t("Una base de datos seleccionada ya no está disponible. Revisa la selección."));
  }
  return { fullServer: false, includeDatabases: draft.databases, databaseSelections: isPicking(draft) ? draft.selected : [], includeMail: draft.mail, includePanelConfig: draft.panel, includePaths: draft.paths };
}

/** `custom` wins over the guided fields. */
export type WhenDraft = { guided: ScheduleDraft; custom: string };
export function whenDraft(expression?: string): WhenDraft {
  if (!expression) return { guided: emptySchedule, custom: "" };
  const guided = readSchedule(expression);
  return ["hourly", "daily", "weekly"].includes(guided.frequency) || guided.frequency === "monthly" && Number(guided.day) <= 28 ? { guided, custom: "" } : { guided: emptySchedule, custom: expression };
}
export const whenExpression = (draft: WhenDraft) => draft.custom.trim() || scheduleExpression(draft.guided);

export const formatSize = (bytes?: number | null) => !bytes ? "—" : bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
export const statusText = (status: string) => status === "completed" ? t("Completada") : status === "failed" ? t("Fallida") : t("En curso");
export const statusTone = (status: string): BadgeTone => status === "completed" ? "success" : status === "failed" ? "danger" : "warning";
export const backupDate = (backup: Backup) => backup.startedAt ?? backup.createdAt ?? "";
/** Only a finished local copy has a file on the server to download or delete. */
export const hasFile = (backup: Backup) => backup.provider === "local" && backup.status === "completed" && !!backup.destination;
export function lastSuccess({ items, meta }: BackupList): string {
  if (meta.lastSuccessAt) return meta.lastSuccessAt;
  return items.filter(item => item.status === "completed").map(item => item.completedAt ?? item.startedAt ?? "").sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? "";
}
export const localCopies = ({ items, meta }: BackupList) => meta.localCount ?? items.filter(item => item.status === "completed" && item.provider === "local").length;
export const storageOptions = (storages: Storage[]) => [{ value: "local", label: t("Local") }, ...storages.filter(item => String(item.id) !== "local").map(item => ({ value: String(item.id), label: `${item.name ?? item.id} (${(item.provider ?? "").toUpperCase()})` }))];
