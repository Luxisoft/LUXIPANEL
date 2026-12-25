// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { DialogFooter, Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Collapsible } from "../../../components/ui/Collapsible";
import { TimeSelects } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { sourcesBody, sourcesDraft, storageOptions, whenDraft, whenExpression, type Schedule, type Storage, type WhenDraft } from "./backup-logic";
import { BackupSources, useBackupDatabases } from "./BackupSources";

export function BackupDrawer({ visible, onClose, actions, storages, onStarted }: { visible: boolean; onClose: () => void; actions: ServerActions; storages: Storage[]; onStarted: (id: number | string) => unknown }) {
  const { panelId, token } = actions;
  const [label, setLabel] = useState(""), [storageId, setStorageId] = useState("local"), [sources, setSources] = useState(() => sourcesDraft());
  const databases = useBackupDatabases(panelId, token, sources, visible);
  useEffect(() => { setSources(sourcesDraft()); setStorageId("local"); }, [panelId]);
  const start = async () => {
    const data = await actions.send<{ jobId?: number | string }>("POST", "/api/backups", { label: label.trim(), storageId, ...sourcesBody(sources, databases.data) }, t("Error al crear backup"));
    onClose(); setLabel("");
    actions.notify(t("Backup iniciado"));
    if (data?.jobId !== undefined) await onStarted(data.jobId);
  };
  return <FormDrawer visible={visible} onClose={onClose} title={t("Crear backup manual")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Iniciar backup")} disabled={!label.trim()} onSubmit={start} />}>
    <Field label={t("Nombre")}><Input value={label} onChangeText={setLabel} placeholder="pre-upgrade" maxLength={128} autoCapitalize="none" /></Field>
    <Field label={t("Destino")}><Select value={storageId} onChange={setStorageId} options={storageOptions(storages)} /></Field>
    <BackupSources panelId={panelId} token={token} draft={sources} onChange={setSources} databases={databases} />
  </FormDrawer>;
}

const WEEKDAYS = () => [t("Domingo"), t("Lunes"), t("Martes"), t("Miércoles"), t("Jueves"), t("Viernes"), t("Sábado")];
type Draft = { name: string; when: WhenDraft; storageId: string; retain: string };

/** `edit` is null while closed and empty for a new one. */
export function ScheduleDrawer({ edit, onClose, actions, storages, defaultRetain, onSaved }: {
  edit: Partial<Schedule> | null; onClose: () => void; actions: ServerActions; storages: Storage[]; defaultRetain: number; onSaved: () => unknown;
}) {
  const { panelId, token } = actions;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [draft, setDraft] = useState<Draft>({ name: "", when: whenDraft(), storageId: "local", retain: "7" }), [sources, setSources] = useState(() => sourcesDraft());
  useEffect(() => {
    if (!edit) return;
    setDraft({ name: edit.name ?? "", when: whenDraft(edit.schedule), storageId: String(edit.storageId ?? "local"), retain: String(edit.retainCount ?? defaultRetain) });
    setSources(edit.id ? sourcesDraft(edit) : sourcesDraft());
  }, [edit]);
  const databases = useBackupDatabases(panelId, token, sources, !!edit);
  const set = (patch: Partial<Draft>) => setDraft(old => ({ ...old, ...patch }));
  const { guided } = draft.when, guide = (patch: Partial<typeof guided>) => set({ when: { guided: { ...guided, ...patch }, custom: "" } });
  const save = async () => {
    const retainCount = Number(draft.retain);
    if (!Number.isInteger(retainCount) || retainCount < 1 || retainCount > 365) throw new Error(t("Elige entre 1 y 365 copias."));
    const body = { name: draft.name.trim(), schedule: whenExpression(draft.when), storageId: draft.storageId, retainCount, ...sourcesBody(sources, databases.data) };
    await actions.send(edit?.id ? "PUT" : "POST", `/api/backups/schedules${edit?.id ? `/${edit.id}` : ""}`, body, t("Error al crear programación"));
    onClose();
    actions.notify(edit?.id ? t("Programación actualizada") : t("Programación creada"));
    await onSaved();
  };
  const targets = storageOptions(storages);
  return <FormDrawer visible={!!edit} onClose={onClose} title={edit?.id ? t("Editar programación") : t("Programar backup")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} disabled={draft.name.trim().length < 2} onSubmit={save} />}>
    <Field label={t("Nombre")}><Input value={draft.name} onChangeText={name => set({ name })} placeholder={t("Backup semanal")} maxLength={128} /></Field>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label={t("Frecuencia")}><Select value={guided.frequency} onChange={frequency => guide({ frequency: frequency as typeof guided.frequency })} options={[
        { value: "hourly", label: t("Cada hora") }, { value: "daily", label: t("Diario") }, { value: "weekly", label: t("Semanal") }, { value: "monthly", label: t("Mensual") }]} /></Field></View>
      <View style={{ flex: 1 }}><Field label={t("Almacenamiento")}><Select value={draft.storageId} onChange={storageId => set({ storageId })} options={targets.some(item => item.value === draft.storageId) ? targets : [...targets, { value: draft.storageId, label: `${draft.storageId} (${t("no disponible")})` }]} /></Field></View>
    </View>
    {guided.frequency === "hourly" ? null : <Field label={t("Hora")}><TimeSelects hour={guided.hour} minute={guided.minuteOfDay} onChange={(hour, minuteOfDay) => guide({ hour, minuteOfDay })} /></Field>}
    {guided.frequency === "weekly" ? <Field label={t("Día de la semana")}><Select value={guided.weekday} onChange={weekday => guide({ weekday })} options={WEEKDAYS().map((label, value) => ({ value: String(value), label }))} /></Field> : null}
    {guided.frequency === "monthly" ? <Field label={t("Día del mes")}><Select value={guided.day} onChange={day => guide({ day })} options={Array.from({ length: 28 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))} /></Field> : null}
    <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Equivale a")}: {whenExpression(draft.when)}</Text>
    <Collapsible key={String(edit?.id ?? "new")} title={t("Expresión cron personalizada")} initiallyOpen={!!whenDraft(edit?.schedule).custom}>
      <Input value={draft.when.custom} onChangeText={custom => set({ when: { guided, custom } })} placeholder="0 3 * * *" autoCapitalize="none" autoCorrect={false} />
    </Collapsible>
    <Field label={t("Copias locales a conservar")} hint={draft.storageId === "local" ? t("Se conservarán las copias locales más recientes de esta programación.") : t("La retención de S3/R2 se configura en el proveedor de nube.")}>
      <Input value={draft.retain} onChangeText={retain => set({ retain: retain.replace(/\D/g, "") })} keyboardType="number-pad" /></Field>
    <BackupSources panelId={panelId} token={token} draft={sources} onChange={setSources} databases={databases} />
  </FormDrawer>;
}
