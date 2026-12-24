// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { canProxy, DNS_TYPES, recordBody, recordDraft, zonePath, type DnsRecord, type RecordDraft } from "./cloudflare-logic";

const TTLS = ["1", "60", "300", "1800", "3600", "86400"];
const ttlText = (ttl: number | string) => String(ttl) === "1" ? t("Auto") : String(ttl);

export function DnsTable({ zone, records, loading, actions, onEdit, onChanged }: { zone: string; records: DnsRecord[]; loading: boolean; actions: ServerActions; onEdit: (record: DnsRecord) => void; onChanged: () => unknown }) {
  const path = (record: DnsRecord) => `${zonePath(zone)}/dns/${encodeURIComponent(record.id)}`;
  const remove = (record: DnsRecord) => actions.ask({
    title: t("Eliminar registro"), message: t("¿Eliminar el registro {name}?", { name: record.name }), confirmLabel: t("Eliminar"),
    run: async () => { await actions.send("DELETE", path(record)); actions.notify(t("Registro eliminado")); await onChanged(); },
  });
  return <ServerDataTable title={t("Registros DNS")} settingsId="dns" rows={records} loading={loading} rowKey={record => record.id} rowName={record => `${record.type} ${record.name}`} columns={[
    { id: "type", header: t("Tipo"), cell: record => record.type, sortable: true, sortValue: record => record.type, width: 80 },
    { id: "name", header: t("Nombre"), cell: record => record.name, sortable: true, sortValue: record => record.name, width: 200 },
    { id: "content", header: t("Contenido"), cell: record => record.content, sortable: true, sortValue: record => record.content, width: 220 },
    { id: "proxied", header: t("Proxy"), cell: record => <StatusBadge label={record.proxied ? t("Proxy") : t("Directo")} tone={record.proxied ? "warning" : "neutral"} />, sortable: true, sortValue: record => record.proxied ? 1 : 0, width: 90 },
    { id: "ttl", header: "TTL", cell: record => ttlText(record.ttl), sortable: true, sortValue: record => record.ttl, width: 80 },
    { id: "server", header: t("Apunta a este servidor"), cell: record => record.pointsToServer ? <StatusBadge label={t("Apunta a este servidor")} tone="success" /> : "", sortable: true, sortValue: record => record.pointsToServer ? 1 : 0, width: 180 },
  ]} filters={[
    { id: "name", kind: "search", placeholder: t("Nombre"), match: (record, query) => `${record.name} ${record.content}`.toLowerCase().includes(query.trim().toLowerCase()) },
    { id: "type", kind: "select", placeholder: t("Tipo"), options: DNS_TYPES.map(value => ({ value, label: value })), match: (record, value) => record.type === value },
  ]} rowActions={[{ id: "edit", label: t("Editar"), icon: <Ti name="edit" size={16} /> }, { id: "delete", label: t("Eliminar"), icon: <Ti name="trash" size={16} />, danger: true }]}
    onRowAction={(id, record) => id === "edit" ? onEdit(record) : remove(record)} onBulkDone={onChanged}
    bulkActions={[bulkDelete<DnsRecord>(record => bulkRequest(actions.panelId, actions.token, "DELETE", path(record)))]} />;
}

export function RecordDrawer({ record, zone, serverIp, onClose, actions, onSaved }: { record: Partial<DnsRecord> | null; zone: string; serverIp: string; onClose: () => void; actions: ServerActions; onSaved: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [draft, setDraft] = useState(() => recordDraft());
  useEffect(() => { if (record) setDraft(recordDraft(record)); }, [record]);
  const set = (patch: Partial<RecordDraft>) => setDraft(old => ({ ...old, ...patch }));
  const save = async () => {
    await actions.send(draft.id ? "PATCH" : "POST", `${zonePath(zone)}/dns${draft.id ? `/${encodeURIComponent(draft.id)}` : ""}`, recordBody(draft));
    onClose();
    actions.notify(t("Registro guardado"));
    await onSaved();
  };
  const ttls = TTLS.includes(draft.ttl) ? TTLS : [...TTLS, draft.ttl];
  return <FormDrawer visible={!!record} onClose={onClose} title={record?.id ? t("Editar") : t("Añadir registro")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Guardar")} onSubmit={save} />}>
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ flex: 1 }}><Field label={t("Tipo")}><Select value={draft.type} onChange={type => set({ type })} options={(DNS_TYPES.includes(draft.type) ? DNS_TYPES : [...DNS_TYPES, draft.type]).map(value => ({ value, label: value }))} /></Field></View>
      <View style={{ flex: 1 }}><Field label="TTL"><Select value={draft.ttl} onChange={ttl => set({ ttl })} options={ttls.map(value => ({ value, label: ttlText(value) }))} /></Field></View>
    </View>
    <Field label={t("Nombre")}><Input value={draft.name} onChangeText={name => set({ name })} autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={t("Contenido")}>
      <Input value={draft.content} onChangeText={content => set({ content })} autoCapitalize="none" autoCorrect={false} />
      {serverIp ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Button size="sm" variant="secondary" label={t("Usar IP del servidor")} onPress={() => set({ content: serverIp })} />
        <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("IP del servidor")}: {serverIp}</Text>
      </View> : null}
    </Field>
    {draft.type === "MX" ? <Field label={t("Prioridad")}><Input value={draft.priority} onChangeText={priority => set({ priority: priority.replace(/\D/g, "") })} keyboardType="number-pad" /></Field> : null}
    {canProxy(draft.type) ? <Checkbox label={t("Proxy")} value={draft.proxied} onChange={proxied => set({ proxied })} /> : null}
  </FormDrawer>;
}
