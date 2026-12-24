// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { Select } from "../../../components/ui/Select";
import { StatusBadge, type BadgeTone } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText as t } from "../../../i18n/native-text";
import { zonePath, type AccessRule } from "./cloudflare-logic";

const tones: Record<string, BadgeTone> = { block: "danger", whitelist: "success", challenge: "warning" };
const modes = () => [{ value: "block", label: t("Bloquear") }, { value: "whitelist", label: t("Permitir") }, { value: "challenge", label: t("Desafío") }];

export function AccessTable({ zone, rules, loading, actions, onChanged }: { zone: string; rules: AccessRule[]; loading: boolean; actions: ServerActions; onChanged: () => unknown }) {
  const path = (rule: AccessRule) => `${zonePath(zone)}/access-rules/${encodeURIComponent(rule.id)}`;
  const options = modes(), label = (mode: string) => options.find(option => option.value === mode)?.label ?? mode;
  return <ServerDataTable title={t("Reglas de acceso IP")} settingsId="access" rows={rules} loading={loading} rowKey={rule => rule.id} rowName={rule => rule.value} columns={[
    { id: "mode", header: t("Acción"), cell: rule => <StatusBadge label={label(rule.mode)} tone={tones[rule.mode] ?? "neutral"} />, sortable: true, sortValue: rule => rule.mode, width: 110 },
    { id: "ip", header: "IP", cell: rule => rule.value, sortable: true, sortValue: rule => rule.value, width: 180 },
    { id: "notes", header: t("Notas"), cell: rule => rule.notes || "—", sortable: true, sortValue: rule => rule.notes ?? "", width: 220 },
  ]} filters={[
    { id: "ip", kind: "search", placeholder: "IP", match: (rule, query) => rule.value.toLowerCase().includes(query.trim().toLowerCase()) },
    { id: "mode", kind: "select", placeholder: t("Acción"), options, match: (rule, value) => rule.mode === value },
  ]} rowActions={[{ id: "delete", label: t("Eliminar"), icon: <Ti name="trash" size={16} />, danger: true }]} onBulkDone={onChanged}
    onRowAction={(_, rule) => actions.ask({
      title: t("Eliminar regla"), message: t("¿Eliminar la regla para {ip}?", { ip: rule.value }), confirmLabel: t("Eliminar"),
      run: async () => { await actions.send("DELETE", path(rule)); actions.notify(t("Regla eliminada")); await onChanged(); },
    })} bulkActions={[bulkDelete<AccessRule>(rule => bulkRequest(actions.panelId, actions.token, "DELETE", path(rule)))]} />;
}

/** `ip` is null while closed; the firewall opens it with the address it just blocked. */
export function AccessDrawer({ ip, zone, onClose, actions, onSaved }: { ip: string | null; zone: string; onClose: () => void; actions: ServerActions; onSaved: () => unknown }) {
  const [draft, setDraft] = useState({ mode: "block", ip: "", notes: "" });
  useEffect(() => { if (ip !== null) setDraft({ mode: "block", ip, notes: "" }); }, [ip]);
  const save = async () => {
    await actions.send("POST", `${zonePath(zone)}/access-rules`, { mode: draft.mode, ip: draft.ip.trim(), ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}) });
    onClose();
    actions.notify(t("Regla creada"));
    await onSaved();
  };
  return <FormDrawer visible={ip !== null} onClose={onClose} title={t("Añadir regla")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} disabled={!draft.ip.trim() || !zone} onSubmit={save} />}>
    <Field label={t("Acción")}><Select value={draft.mode} onChange={mode => setDraft({ ...draft, mode })} options={modes()} /></Field>
    <Field label={t("IP / rango")}><Input value={draft.ip} onChangeText={value => setDraft({ ...draft, ip: value })} placeholder="203.0.113.10 · 203.0.113.0/24" autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Notas")}><Input value={draft.notes} onChangeText={notes => setDraft({ ...draft, notes })} /></Field>
  </FormDrawer>;
}
