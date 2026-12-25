// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { ConfirmDialog } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { ModuleTabPanel } from "../../../components/server/ModuleLayouts";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import type { ServerLoadState } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { actionIcon, Card, errorOf, RevealBox, useTokens, type Notify } from "../service-bits";
import { DetectedTable } from "./DetectedTable";
import { GatewayForm } from "./GatewayForm";
import { when, type Detected, type Gateway } from "./types";

const authOf = (gateway: Gateway) => gateway.apiKeys?.length ? `${gateway.apiKeys.length} API key${gateway.apiKeys.length > 1 ? "s" : ""}` : gateway.ipRestrictions ? "IP" : "—";
export const gatewayColumns = (language: string): ServerColumn<Gateway>[] => [
  { id: "name", header: nativeText("Nombre"), hideable: false, sortable: true, sortValue: row => row.name, cell: row => row.name, width: 170 },
  { id: "auth", header: nativeText("Auth"), cell: authOf, width: 100 },
  { id: "recibidos", header: nativeText("Recibidos"), sortable: true, sortValue: row => row.receivedCount ?? 0, cell: row => String(row.receivedCount ?? 0), width: 90 },
  { id: "ultima", header: nativeText("Última"), sortable: true, sortValue: row => row.lastReceivedAt ?? "", cell: row => when(row.lastReceivedAt, language), width: 160 },
  { id: "estado", header: nativeText("Estado"), hideable: false, sortable: true, sortValue: row => row.enabled ? 0 : 1, cell: row => <StatusBadge tone={row.enabled ? "success" : "neutral"} label={nativeText(row.enabled ? "Activo" : "Pausado")} />, width: 100 },
];

export function ReceiveSection({ panelId, token, gateways, detected, creating, onCreating, notify }: {
  panelId: string; token: string; gateways: ServerLoadState<Gateway[]>; detected: ServerLoadState<Detected[]>;
  creating: boolean; onCreating: (open: boolean) => void; notify: Notify;
}) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const [part, setPart] = useState("endpoints");
  const [editing, setEditing] = useState<Gateway | null>(null);
  const [payloads, setPayloads] = useState<Gateway | null>(null);
  const [deleting, setDeleting] = useState<Gateway | null>(null);
  const [url, setUrl] = useState("");
  const rows = Array.isArray(gateways.data) ? gateways.data : [];
  const receivers = useMemo(() => (Array.isArray(detected.data) ? detected.data : []).filter(item => item.category === "receive-data"), [detected.data]);
  const columns = useMemo(() => gatewayColumns(language), [language]);
  const filters = useMemo<ServerFilter<Gateway>[]>(() => [
    { id: "name", kind: "search", placeholder: nativeText("Buscar nombre…"), match: (row, query) => row.name.toLowerCase().includes(query) },
    { id: "estado", kind: "select", placeholder: nativeText("Estado"), options: [{ value: "on", label: nativeText("Activo") }, { value: "off", label: nativeText("Pausado") }], match: (row, value) => row.enabled === (value === "on") },
  ], [language]);
  const actions = useMemo<ServerRowAction<Gateway>[]>(() => [
    { id: "copy", label: nativeText("Copiar URL"), icon: actionIcon("link") },
    { id: "payloads", label: nativeText("Ver payloads"), icon: actionIcon("database") },
    { id: "edit", label: nativeText("Editar"), icon: actionIcon("pencil") },
    { id: "delete", label: nativeText("Eliminar"), icon: actionIcon("trash"), danger: true },
  ], [language]);
  const removeGateway = (row: Gateway) => bulkRequest(panelId, token, "DELETE", `/api/webhooks/gateways/${row.id}`);
  const run = (id: string, row: Gateway) => {
    if (id === "copy") { if (row.ingestUrl) void Clipboard.setStringAsync(row.ingestUrl).then(() => notify(nativeText("URL copiada"))); }
    else if (id === "payloads") setPayloads(row);
    else if (id === "edit") setEditing(row);
    else setDeleting(row);
  };
  const samples = payloads?.recentPayloads ?? [];
  return <>
    <SegmentedControl scroll value={part} onChange={setPart} items={[{ key: "endpoints", label: nativeText("Recibir datos") }, { key: "receivers", label: nativeText("Receptores detectados en el servidor") }]} />
    <ModuleTabPanel active={part === "endpoints"}>
      <RevealBox title={nativeText("URL del webhook — envía las peticiones aquí")} value={url} onHide={() => setUrl("")} />
      <ServerDataTable settingsId="receive" title={nativeText("Recibir datos")} rows={rows} rowKey={row => String(row.id)} rowName={row => row.name} loading={gateways.loading}
        columns={columns} filters={filters} rowActions={actions} onRowAction={run} bulkActions={[bulkDelete(removeGateway)]} onBulkDone={gateways.reload} />
    </ModuleTabPanel>
    <ModuleTabPanel active={part === "receivers"}>
      <DetectedTable panelId={panelId} token={token} title={nativeText("Receptores detectados en el servidor")} rows={receivers} loading={detected.loading} reload={detected.reload} notify={notify} rescan readOnly />
    </ModuleTabPanel>
    {creating || editing ? <GatewayForm key={editing?.id ?? "new"} panelId={panelId} token={token} gateway={editing ?? undefined} onClose={() => { onCreating(false); setEditing(null); }}
      onSaved={created => { onCreating(false); setEditing(null); if (created?.ingestUrl) setUrl(created.ingestUrl); notify(nativeText(editing ? "Webhook actualizado" : "Webhook creado")); void gateways.reload(); }} /> : null}
    <FormDrawer visible={!!payloads} onClose={() => setPayloads(null)} title={nativeText("Payloads recibidos")}>
      {!samples.length ? <Text style={{ color: tokens.textMuted }}>{nativeText("Aún no se ha recibido ningún payload.")}</Text> : null}
      {samples.map((item, index) => <Card key={item.id ?? index}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Text style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 11 }}>{item.method ?? ""}</Text>
          <Text style={{ color: tokens.textMuted, fontSize: 11, flex: 1 }}>{item.ip ?? ""}</Text>
          <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{when(item.receivedAt, language)}</Text>
        </View>
        <Text selectable style={{ color: tokens.textSecondary, fontFamily: "monospace", fontSize: 12 }}>{typeof item.data === "string" ? item.data : JSON.stringify(item.data, null, 2)}</Text>
      </Card>)}
    </FormDrawer>
    <ConfirmDialog visible={!!deleting} title={nativeText("Eliminar webhook")} message={nativeText('¿Eliminar el webhook "{name}"? Se perderán los payloads almacenados.', { name: deleting?.name ?? "" })}
      confirmLabel={nativeText("Sí, eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setDeleting(null)}
      onConfirm={async () => { const result = await removeGateway(deleting!); if (!result.ok) throw errorOf(result.error); setDeleting(null); notify(nativeText("Webhook eliminado")); void gateways.reload(); }} />
  </>;
}
