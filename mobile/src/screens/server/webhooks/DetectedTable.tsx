// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { ConfirmDialog, InfoBox } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { actionIcon, Detail, errorOf, type Notify } from "../service-bits";
import type { Detected } from "./types";

const SOURCES: Record<string, string> = { sidecar: "Panel", "git-hook": "Git hook", nginx: "Nginx", cron: "Cron", systemd: "systemd", config: "Config", project: "Proyecto" };
const sourceName = (source: string) => nativeText(SOURCES[source] ?? source);
/** Only the panel's own webhooks and Git hooks can be changed from here. */
export const canManageDetected = (row: Detected) => row.source === "sidecar" || row.source === "git-hook";
const stateName = (enabled: boolean | null) => enabled === true ? nativeText("Activo") : enabled === false ? nativeText("Inactivo") : "—";
export const detectedColumns = (): ServerColumn<Detected>[] => [
  { id: "origen", header: nativeText("Origen"), sortable: true, sortValue: row => sourceName(row.source), cell: row => <StatusBadge label={sourceName(row.source)} />, width: 100 },
  { id: "name", header: nativeText("Nombre"), sortable: true, sortValue: row => row.name ?? "", cell: row => row.name ?? "", width: 150 },
  { id: "target", header: nativeText("Destino"), hideable: false, sortable: true, sortValue: row => row.target ?? "", cell: row => row.target ?? "", width: 240 },
  { id: "location", header: nativeText("Ubicación"), sortable: true, sortValue: row => row.location ?? "", cell: row => row.location ?? "", width: 240 },
  { id: "estado", header: nativeText("Estado"), sortable: true, sortValue: row => stateName(row.enabled), cell: row => <StatusBadge tone={row.enabled ? "success" : "neutral"} label={stateName(row.enabled)} />, width: 100 },
];

export async function rescan(panelId: string, token: string, reload: () => Promise<void>, notify: Notify) {
  const response = await callServerApi(panelId, token, "POST", "/api/webhooks/discovered/scan");
  if (!response.ok) { notify(response.error ?? nativeText("No se pudo completar la operación."), true); return; }
  notify(nativeText("Escaneo completado: {count}", { count: unwrap<Detected[]>(response)?.length ?? 0 }));
  await reload();
}

export function DetectedTable({ panelId, token, title, settingsId, rows, loading, reload, notify, readOnly = false, rescan: withRescan = false }: {
  panelId: string; token: string; title: string; settingsId?: string; rows: Detected[]; loading: boolean; reload: () => Promise<void>; notify: Notify; readOnly?: boolean; rescan?: boolean;
}) {
  const language = loadSessionState().language;
  const [detail, setDetail] = useState<Detected | null>(null);
  const [deleting, setDeleting] = useState<Detected | null>(null);
  const [scanning, setScanning] = useState(false);
  const columns = useMemo(detectedColumns, [language]);
  const filters = useMemo<ServerFilter<Detected>[]>(() => [
    { id: "target", kind: "search", placeholder: nativeText("Buscar destino…"), match: (row, query) => (row.target ?? "").toLowerCase().includes(query) },
    { id: "origen", kind: "select", placeholder: nativeText("Origen"), options: Object.keys(SOURCES).map(value => ({ value, label: sourceName(value) })), match: (row, value) => row.source === value },
  ], [language]);
  const actions = useMemo<ServerRowAction<Detected>[]>(() => [
    { id: "detail", label: nativeText("Ver detalle"), icon: actionIcon("eye") },
    ...(readOnly ? [] : [
      // App-only: the panel can also pause and resume the ones it manages.
      { id: "enable", label: nativeText("Activar"), icon: actionIcon("player-play"), applies: (row: Detected) => canManageDetected(row) && row.enabled === false },
      { id: "disable", label: nativeText("Desactivar"), icon: actionIcon("player-pause"), applies: (row: Detected) => canManageDetected(row) && row.enabled === true },
      { id: "delete", label: nativeText("Eliminar"), icon: actionIcon("trash"), danger: true },
    ]),
  ], [language, readOnly]);
  const act = (row: Detected, op: string) => bulkRequest(panelId, token, "POST", "/api/webhooks/discovered/action", { id: String(row.id), op });
  const run = async (id: string, row: Detected) => {
    if (id === "detail") setDetail(row);
    else if (id === "delete") setDeleting(row);
    else { const result = await act(row, id); if (result.ok) void reload(); else notify(errorOf(result.error).message, true); }
  };
  return <>
    {withRescan ? <Button size="sm" variant="secondary" style={{ alignSelf: "flex-end" }} icon={<Ti name="refresh" />} label={nativeText("Reescanear")} loading={scanning}
      onPress={() => { setScanning(true); void rescan(panelId, token, reload, notify).finally(() => setScanning(false)); }} /> : null}
    <ServerDataTable settingsId={settingsId} title={title} rows={rows} rowKey={row => String(row.id)} rowName={row => row.name || row.target || String(row.id)} loading={loading} columns={columns} filters={filters}
      rowActions={actions} onRowAction={(id, row) => void run(id, row)} bulkActions={readOnly ? undefined : [bulkDelete(row => act(row, "delete"), canManageDetected)]} onBulkDone={reload} />
    <FormDrawer visible={!!detail} onClose={() => setDetail(null)} title={nativeText("Detalle del webhook detectado")}>
      {detail ? <>
        <Detail label={nativeText("Origen")} value={sourceName(detail.source)} />
        <Detail label={nativeText("Destino")} value={detail.target ?? ""} mono />
        <Detail label={nativeText("Ubicación")} value={detail.location ?? ""} mono />
        <Detail label={nativeText("Información")} value={detail.detail ?? "—"} />
        <Detail label={nativeText("Configuración")} value={detail.raw ?? "—"} mono />
        <InfoBox>{nativeText(detail.managed ? "Este webhook lo gestiona el panel" : "Solo lectura: gestiónalo desde su módulo correspondiente")}</InfoBox>
      </> : null}
    </FormDrawer>
    <ConfirmDialog visible={!!deleting} title={nativeText("Eliminar webhook detectado")} message={nativeText('¿Eliminar "{name}"? Esto modifica el archivo en el servidor.', { name: deleting?.name ?? "" })}
      confirmLabel={nativeText("Sí, eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setDeleting(null)}
      onConfirm={async () => { const result = await act(deleting!, "delete"); if (!result.ok) throw errorOf(result.error, "No se pudo eliminar"); setDeleting(null); notify(nativeText("Eliminado")); void reload(); }} />
  </>;
}
