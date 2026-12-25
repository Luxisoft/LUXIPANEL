// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi, unwrap } from "../../../api/serverApi";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { Checkbox, ConfirmDialog, DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable, type ServerColumn, type ServerFilter, type ServerRowAction } from "../../../components/server/ServerDataTable";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge, type BadgeTone } from "../../../components/ui/StatusBadge";
import type { ServerLoadState } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { loadSessionState } from "../../../lib/session-state";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { actionIcon, Card, errorOf, RevealBox, useTokens, type Notify } from "../service-bits";
import { when, type Hook } from "./types";

type Delivery = { event: string; delivered: boolean; status: number | null; attempts: number; at: string };
export const hookState = (hook: Hook) => !hook.enabled ? "Pausado" : Number(hook.failureCount) > 0 ? "Fallando" : "Activo";
const TONES: Record<string, BadgeTone> = { Activo: "success", Pausado: "neutral", Fallando: "danger" };
export const hookColumns = (): ServerColumn<Hook>[] => [
  { id: "url", header: nativeText("URL"), hideable: false, sortable: true, sortValue: row => row.url, cell: row => row.url, width: 260 },
  { id: "eventos", header: nativeText("Eventos"), cell: row => (row.events ?? []).join(", "), width: 200 },
  { id: "estado", header: nativeText("Estado"), hideable: false, sortable: true, sortValue: hookState, cell: row => <StatusBadge tone={TONES[hookState(row)]} label={nativeText(hookState(row))} />, width: 100 },
];

/** Outgoing notifications of the panel: registration, test, deliveries and signing secret. */
export function OutboundSection({ panelId, token, hooks, events, creating, onCreating, notify }: {
  panelId: string; token: string; hooks: ServerLoadState<Hook[]>; events: string[]; creating: boolean; onCreating: (open: boolean) => void; notify: Notify;
}) {
  const tokens = useTokens();
  const language = loadSessionState().language;
  const [editing, setEditing] = useState<Hook | null>(null);
  const [asking, setAsking] = useState<{ hook: Hook; rotate: boolean } | null>(null);
  const [secret, setSecret] = useState("");
  const [history, setHistory] = useState<{ id: number; rows?: Delivery[]; error?: string } | null>(null);
  const columns = useMemo(hookColumns, [language]);
  const filters = useMemo<ServerFilter<Hook>[]>(() => [
    { id: "url", kind: "search", placeholder: nativeText("Buscar URL…"), match: (row, query) => row.url.toLowerCase().includes(query) },
    { id: "estado", kind: "select", placeholder: nativeText("Estado"), options: Object.keys(TONES).map(value => ({ value, label: nativeText(value) })), match: (row, value) => hookState(row) === value },
  ], [language]);
  const actions = useMemo<ServerRowAction<Hook>[]>(() => [
    { id: "edit", label: nativeText("Editar"), icon: actionIcon("pencil") },
    { id: "test", label: nativeText("Enviar prueba"), icon: actionIcon("send") },
    { id: "history", label: nativeText("Historial"), icon: actionIcon("history") },
    { id: "regenerate", label: nativeText("Rotar secret"), icon: actionIcon("refresh") },
    { id: "delete", label: nativeText("Eliminar"), icon: actionIcon("trash"), danger: true },
  ], [language]);
  const request = (method: "POST" | "DELETE", row: Hook, suffix = "") => bulkRequest(panelId, token, method, `/api/webhooks/${row.id}${suffix}`);
  const loadHistory = async (id: number) => {
    setHistory(old => old?.id === id ? old : { id });
    const response = await callServerApi(panelId, token, "GET", `/api/webhooks/${id}/deliveries`);
    const next = response.ok ? { id, rows: unwrap<Delivery[]>(response) ?? [] } : { id, error: response.error ?? nativeText("No se pudieron cargar las entregas.") };
    setHistory(old => old?.id === id ? next : old);
  };
  const run = async (id: string, row: Hook) => {
    if (id === "edit") setEditing(row);
    else if (id === "history") void loadHistory(row.id);
    else if (id === "test") {
      const result = await request("POST", row, "/test");
      notify(result.ok ? nativeText("Prueba entregada correctamente.") : result.error ?? nativeText("La entrega de prueba falló."), !result.ok);
      void loadHistory(row.id);
    } else setAsking({ hook: row, rotate: id === "regenerate" });
  };
  const confirm = async () => {
    const { hook, rotate } = asking!;
    if (rotate) {
      const response = await callServerApi(panelId, token, "POST", `/api/webhooks/${hook.id}/regenerate-secret`);
      if (!response.ok) throw errorOf(response.error, "Error al rotar");
      setSecret(unwrap<{ secret?: string }>(response)?.secret ?? "");
      notify(nativeText("Secret rotado"));
    } else {
      const result = await request("DELETE", hook);
      if (!result.ok) throw errorOf(result.error, "Error al eliminar");
      setHistory(old => old?.id === hook.id ? null : old);
      notify(nativeText("Webhook eliminado"));
      void hooks.reload();
    }
    setAsking(null);
  };
  return <>
    <RevealBox title={nativeText("Secreto de firma · cópialo ahora")} hint={nativeText("Se muestra una sola vez. Configúralo en el receptor para verificar X-Luxipanel-Signature.")} value={secret} onHide={() => setSecret("")} />
    <ServerDataTable settingsId="webhooks" title={nativeText("Salientes")} rows={Array.isArray(hooks.data) ? hooks.data : []} rowKey={row => String(row.id)} rowName={row => row.url} loading={hooks.loading}
      columns={columns} filters={filters} rowActions={actions} onRowAction={(id, row) => void run(id, row)} onBulkDone={hooks.reload}
      bulkActions={[{ id: "test", label: nativeText("Enviar prueba"), icon: actionIcon("send"), run: row => request("POST", row, "/test") }, bulkDelete<Hook>(row => request("DELETE", row))]} />
    {history ? <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: tokens.textPrimary, fontWeight: "600" }}>{nativeText("Entregas recientes")}</Text>
        <Pressable accessibilityRole="button" onPress={() => setHistory(null)} hitSlop={8}><Text style={{ color: tokens.brand, fontSize: 12 }}>{nativeText("Cerrar")}</Text></Pressable>
      </View>
      {history.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 12 }}>{localizeServerError(history.error)}</Text>
        : !history.rows ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Cargando entregas…")}</Text>
        : !history.rows.length ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Todavía no hay entregas registradas.")}</Text>
        : history.rows.map((row, index) => <Text key={index} style={{ color: row.delivered ? tokens.textSecondary : tokens.danger, fontSize: 12, borderTopWidth: index ? 1 : 0, borderColor: tokens.border, paddingTop: 6 }}>
          {`${when(row.at, language)} · ${row.event} · ${nativeText(row.delivered ? "Entregado" : "Fallido")} · HTTP ${row.status ?? "—"} · ${nativeText("Intentos: {count}", { count: row.attempts })}`}
        </Text>)}
    </Card> : null}
    {creating || editing ? <HookForm key={editing?.id ?? "new"} panelId={panelId} token={token} hook={editing ?? undefined} events={events} onClose={() => { onCreating(false); setEditing(null); }}
      onSaved={value => { onCreating(false); setEditing(null); if (value) setSecret(value); notify(nativeText(editing ? "Webhook actualizado" : "Webhook creado")); void hooks.reload(); }} /> : null}
    <ConfirmDialog visible={!!asking} danger={!asking?.rotate} title={nativeText(asking?.rotate ? "Rotar secret" : "Eliminar webhook")}
      message={nativeText(asking?.rotate ? "¿Rotar el secret de este webhook? Deberás actualizar el receptor." : "¿Eliminar este webhook?")}
      confirmLabel={nativeText(asking?.rotate ? "Sí, rotar" : "Eliminar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setAsking(null)} onConfirm={confirm} />
  </>;
}

function HookForm({ panelId, token, hook, events, onClose, onSaved }: { panelId: string; token: string; hook?: Hook; events: string[]; onClose: () => void; onSaved: (secret?: string) => void }) {
  const [name, setName] = useState(hook?.name ?? "");
  const [url, setUrl] = useState(hook?.url ?? "");
  const [chosen, setChosen] = useState<string[]>(hook?.events ?? []);
  const [enabled, setEnabled] = useState(hook ? !!hook.enabled : true);
  const save = async () => {
    if (name.trim().length < 2 || !/^https?:\/\//i.test(url.trim())) throw new Error(nativeText("Completa nombre, URL HTTP(S) y al menos un evento."));
    if (!chosen.length) throw new Error(nativeText("Selecciona al menos un evento."));
    const response = await callServerApi(panelId, token, hook ? "PUT" : "POST", hook ? `/api/webhooks/${hook.id}` : "/api/webhooks", { name: name.trim(), url: url.trim(), events: chosen, enabled });
    if (!response.ok) throw errorOf(response.error, "Error al guardar");
    clearSavedChanges(panelId);
    onSaved(unwrap<{ secret?: string }>(response)?.secret);
  };
  return <FormDrawer visible onClose={onClose} title={nativeText(hook ? "Editar webhook" : "Nuevo webhook")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} onSubmit={save} />}>
    <Field label={nativeText("Nombre")}><Input value={name} onChangeText={setName} maxLength={128} /></Field>
    <Field label={nativeText("URL del endpoint")}><Input value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} placeholder={nativeText("https://ejemplo.com/webhook")} /></Field>
    <Field label={nativeText("Eventos a escuchar")}>{events.map(event => <Checkbox key={event} value={chosen.includes(event)} label={event} onChange={on => setChosen(old => on ? [...old, event] : old.filter(item => item !== event))} />)}</Field>
    <Checkbox value={enabled} onChange={setEnabled} label={nativeText("Webhook activo")} />
  </FormDrawer>;
}
