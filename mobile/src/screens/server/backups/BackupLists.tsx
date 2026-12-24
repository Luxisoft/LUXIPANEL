// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { bulkRequest } from "../../../components/server/bulk-presets";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { getThemeTokens } from "../../../theme/colors";
import { IconAction } from "../module-kit";
import { backupDate, formatSize, hasFile, statusText, statusTone, type Backup, type BackupList, type Schedule } from "./backup-logic";
import { downloadBackup } from "./download-backup";

const icon = (name: TiName) => <Ti name={name} size={16} />;
const removable = (backup: Backup) => backup.status !== "running";
const when = (value: string) => value ? new Date(value).toLocaleString(loadSessionState().language, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export function HistoryTable({ list, loading, actions, onChanged }: { list: BackupList | null; loading: boolean; actions: ServerActions; onChanged: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [failure, setFailure] = useState<Backup | null>(null);
  const rows = list?.items ?? [], total = list?.meta.total ?? 0;
  const path = (backup: Backup) => `/api/backups/${encodeURIComponent(backup.id)}`;
  const remove = (backup: Backup) => {
    const file = hasFile(backup), label = backup.label;
    actions.ask({
      title: file ? t("Eliminar backup") : t("Quitar registro"), confirmLabel: file ? t("Eliminar copia") : t("Quitar del historial"),
      message: file ? t("¿Eliminar el backup \"{label}\"?", { label }) : t("¿Quitar «{label}» del historial? El objeto en la nube se conservará.", { label }),
      run: async () => { await actions.send("DELETE", path(backup), undefined, t("Error al eliminar")); actions.notify(file ? t("Backup eliminado") : t("Registro quitado del historial")); await onChanged(); },
    });
  };
  const run: Record<string, (backup: Backup) => unknown> = {
    download: backup => actions.attempt(async () => { actions.notify(t("Preparando descarga…")); await downloadBackup(actions.panelId, backup); }),
    delete: remove, remove, details: setFailure, refresh: onChanged,
  };
  return <View style={{ gap: 8 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{total > rows.length ? t("Mostrando {shown} de {total} copias", { shown: rows.length, total }) : t("{count} copias", { count: rows.length })}</Text>
    <ServerDataTable title={t("Copias de seguridad")} settingsId="history" rows={rows} loading={loading} rowKey={backup => String(backup.id)} rowName={backup => backup.label} columns={[
      { id: "label", header: t("Nombre"), cell: backup => backup.label, sortable: true, sortValue: backup => backup.label, width: 170 },
      { id: "status", header: t("Estado"), cell: backup => <StatusBadge label={statusText(backup.status)} tone={statusTone(backup.status)} />, sortable: true, sortValue: backup => backup.status, width: 110 },
      { id: "size", header: t("Tamaño"), cell: backup => formatSize(backup.sizeBytes), sortable: true, sortValue: backup => backup.sizeBytes ?? 0, width: 90 },
      { id: "storage", header: t("Destino"), cell: backup => <StatusBadge label={backup.provider} tone={backup.provider === "local" ? "neutral" : "info"} />, sortable: true, sortValue: backup => backup.provider, width: 90 },
      { id: "date", header: t("Fecha"), cell: backup => when(backupDate(backup)), sortable: true, sortValue: backup => Date.parse(backupDate(backup)) || 0, width: 140 },
    ]} filters={[
      { id: "label", kind: "search", placeholder: t("Buscar copia..."), match: (backup, query) => backup.label.toLowerCase().includes(query.trim().toLowerCase()) },
      { id: "storage", kind: "select", placeholder: t("Destino"), options: ["local", "s3", "r2"].map(value => ({ value, label: value })), match: (backup, value) => backup.provider === value },
    ]} rowActions={[
      { id: "download", label: t("Descargar"), icon: icon("download"), applies: hasFile },
      { id: "delete", label: t("Eliminar copia"), icon: icon("trash"), danger: true, applies: hasFile },
      { id: "remove", label: t("Quitar del historial"), icon: icon("history"), danger: true, applies: backup => removable(backup) && !hasFile(backup) },
      { id: "details", label: t("Ver error"), icon: icon("alert-circle"), applies: backup => !!backup.error },
      { id: "refresh", label: t("Actualizar estado"), icon: icon("refresh"), applies: backup => backup.status === "running" },
    ]} onRowAction={(id, backup) => void run[id]?.(backup)} onBulkDone={onChanged}
    bulkActions={[{ id: "delete", label: t("Eliminar seleccionados"), icon: icon("trash"), danger: true, applies: removable, run: backup => bulkRequest(actions.panelId, actions.token, "DELETE", path(backup)),
      warning: marked => marked.some(backup => backup.provider !== "local") ? t("Los objetos S3/R2 se conservarán.") : undefined }]} />
    <FormDrawer visible={!!failure} onClose={() => setFailure(null)} title={failure?.label ?? ""} footer={<Button label={t("Cerrar")} variant="ghost" onPress={() => setFailure(null)} style={{ flex: 1 }} />}>
      <Text selectable style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(failure?.error ?? "")}</Text>
    </FormDrawer>
  </View>;
}

export function ScheduleList({ schedules, actions, onEdit, onChanged }: { schedules: Schedule[] | null; actions: ServerActions; onEdit: (schedule: Schedule) => void; onChanged: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  const path = (schedule: Schedule) => `/api/backups/schedules/${encodeURIComponent(schedule.id)}`;
  const toggle = (schedule: Schedule) => actions.attempt(async () => { await actions.send("PUT", path(schedule), { enabled: !schedule.enabled }); await onChanged(); });
  const remove = (schedule: Schedule) => actions.ask({
    title: t("Eliminar programación"), message: t("¿Eliminar esta programación?"), confirmLabel: t("Eliminar"),
    run: async () => { await actions.send("DELETE", path(schedule), undefined, t("Error al eliminar")); actions.notify(t("Programación eliminada")); await onChanged(); },
  });
  if (!schedules?.length) return <Text style={{ ...muted, paddingVertical: 20, textAlign: "center" }}>{schedules ? t("Sin programaciones") : t("Cargando...")}</Text>;
  return <View>{schedules.map(schedule => <View key={schedule.id} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 10, borderTopWidth: 1, borderColor: tokens.border }}>
    <View style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{schedule.name}</Text>
        <StatusBadge label={schedule.enabled ? t("Activa") : t("Pausada")} tone={schedule.enabled ? "success" : "neutral"} /></View>
      <Text style={muted}>{`${schedule.schedule} · ${schedule.fullServer ? t("servidor completo") : schedule.provider ?? "local"} · ${schedule.retainCount ?? "—"} ${t("copias")}`}</Text>
    </View>
    <IconAction icon={schedule.enabled ? "player-pause" : "player-play"} label={`${schedule.enabled ? t("Pausar") : t("Activar")} ${schedule.name}`} disabled={actions.busy} onPress={() => void toggle(schedule)} />
    <IconAction icon="pencil" label={`${t("Editar")} ${schedule.name}`} onPress={() => onEdit(schedule)} />
    <IconAction icon="trash" danger label={`${t("Eliminar")} ${schedule.name}`} onPress={() => remove(schedule)} />
  </View>)}</View>;
}
