// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { bulkRequest } from "../../../components/server/bulk-presets";
import { ConfirmDialog, DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { DateTimeField } from "../../../components/ui/DateTimeField";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import type { ServerLoadState } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { loadSessionState } from "../../../lib/session-state";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { actionIcon, errorOf, RevealBox, type Notify } from "../service-bits";
import { when, type ApiKey } from "./types";

export const keyColumns = (language: string): ServerColumn<ApiKey>[] => [
  { id: "name", header: nativeText("Nombre"), hideable: false, sortable: true, sortValue: row => row.name, cell: row => row.name, width: 170 },
  { id: "prefix", header: nativeText("Prefijo"), sortable: true, sortValue: row => row.keyPrefix ?? row.prefix ?? "", cell: row => row.keyPrefix ?? row.prefix ?? "lxp_...", width: 120 },
  { id: "creada", header: nativeText("Creada"), sortable: true, sortValue: row => row.createdAt ?? "", cell: row => when(row.createdAt, language, false), width: 110 },
  { id: "expira", header: nativeText("Expira"), sortable: true, sortValue: row => row.expiresAt ?? "", cell: row => row.expiresAt ? when(row.expiresAt, language, false) : nativeText("Sin expiración"), width: 120 },
];

export function KeysSection({ panelId, token, keys, creating, onCreating, notify }: {
  panelId: string; token: string; keys: ServerLoadState<ApiKey[]>; creating: boolean; onCreating: (open: boolean) => void; notify: Notify;
}) {
  const language = loadSessionState().language;
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [created, setCreated] = useState("");
  const columns = useMemo(() => keyColumns(language), [language]);
  const filters = useMemo<ServerFilter<ApiKey>[]>(() => [{ id: "name", kind: "search", placeholder: nativeText("Buscar nombre…"), match: (row, query) => row.name.toLowerCase().includes(query) }], [language]);
  const actions = useMemo<ServerRowAction<ApiKey>[]>(() => [{ id: "revoke", label: nativeText("Revocar"), icon: actionIcon("trash"), danger: true }], [language]);
  const revoke = (row: ApiKey) => bulkRequest(panelId, token, "DELETE", `/api/api-keys/${row.id}`);
  return <>
    <RevealBox title={nativeText("Clave API creada — cópiala ahora, no se mostrará de nuevo")} value={created} onHide={() => setCreated("")} />
    <ServerDataTable settingsId="keys" title={nativeText("Clave APIs")} rows={Array.isArray(keys.data) ? keys.data : []} rowKey={row => String(row.id)} rowName={row => row.name} loading={keys.loading}
      columns={columns} filters={filters} rowActions={actions} onRowAction={(_, row) => setRevoking(row)} bulkActions={[{ id: "revoke", label: nativeText("Revocar"), icon: actionIcon("trash"), danger: true, run: revoke }]} onBulkDone={keys.reload} />
    {creating ? <KeyForm panelId={panelId} token={token} onClose={() => onCreating(false)} onCreated={key => { onCreating(false); setCreated(key); void keys.reload(); }} /> : null}
    <ConfirmDialog visible={!!revoking} title={nativeText("Revocar clave API")} message={nativeText('¿Revocar la clave API "{name}"?', { name: revoking?.name ?? "" })}
      confirmLabel={nativeText("Sí, revocar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setRevoking(null)}
      onConfirm={async () => { const result = await revoke(revoking!); if (!result.ok) throw errorOf(result.error, "Error al revocar"); setRevoking(null); notify(nativeText("Key revocada")); void keys.reload(); }} />
  </>;
}

function KeyForm({ panelId, token, onClose, onCreated }: { panelId: string; token: string; onClose: () => void; onCreated: (key: string) => void }) {
  const [name, setName] = useState("");
  const [expires, setExpires] = useState<Date | null>(null);
  const save = async () => {
    // The server only takes a full date; the key works until the chosen day ends.
    const end = expires && new Date(expires.getFullYear(), expires.getMonth(), expires.getDate(), 23, 59, 59);
    const response = await callServerApi(panelId, token, "POST", "/api/api-keys", { name: name.trim(), ...(end ? { expiresAt: end.toISOString() } : null) });
    if (!response.ok) throw errorOf(response.error, "Error al crear la key");
    clearSavedChanges(panelId);
    const data = unwrap<{ key?: string; plaintext?: string }>(response);
    onCreated(data?.key ?? data?.plaintext ?? "");
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Nueva Clave API")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Crear key")} disabled={name.trim().length < 2} onSubmit={save} />}>
    <Field label={nativeText("Nombre descriptivo")}><Input value={name} onChangeText={setName} maxLength={128} placeholder={nativeText("Mi integración")} /></Field>
    <Field label={nativeText("Expira (opcional)")}><DateTimeField value={expires} onChange={setExpires} withTime={false} clearable label={nativeText("Expira (opcional)")} /></Field>
  </FormDrawer>;
}
