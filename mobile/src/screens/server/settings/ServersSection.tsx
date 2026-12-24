// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { Checkbox, DialogFooter, Field } from "../../../components/server/Form";
import { bulkDelete, bulkRequest } from "../../../components/server/bulk-presets";
import { ServerDataTable, type ServerColumn } from "../../../components/server/ServerDataTable";
import { sendToServer, type ServerActions } from "../../../components/server/use-server-actions";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti, type TiName } from "../../../features/app/Ti";
import type { useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";

export type PanelServer = {
  id: string; name?: string; host?: string; port?: number; username?: string; authType?: "key" | "password"; isLocal?: boolean; enabled?: boolean;
  hostFingerprint?: string | null; hostFingerprintPending?: string | null; hasLuxipanel?: boolean; luxipanelBaseUrl?: string | null; allowedUserIds?: string[];
};
export type ServerList = ReturnType<typeof useServerResource<PanelServer[]>>;
type Draft = { name: string; host: string; port: string; username: string; authType: "key" | "password"; key: string; passphrase: string; password: string; hasLuxipanel: boolean; luxipanelBaseUrl: string; enabled: boolean; users: string };

const draftOf = (server?: PanelServer): Draft => ({
  name: server?.name ?? "", host: server?.host ?? "", port: String(server?.port ?? 22), username: server?.username ?? "", authType: server?.authType ?? "key", key: "", passphrase: "", password: "",
  hasLuxipanel: server?.hasLuxipanel === true, luxipanelBaseUrl: server?.luxipanelBaseUrl ?? "", enabled: server?.enabled !== false, users: (server?.allowedUserIds ?? []).join("\n"),
});

/** Body of a new or changed server. An empty secret keeps the one the server already has. */
export function serverBody(draft: Draft, editing: boolean): Record<string, unknown> {
  const name = draft.name.trim(), host = draft.host.trim(), username = draft.username.trim(), port = Math.trunc(Number(draft.port));
  if (!name) throw new Error(nativeText("Indica un nombre"));
  if (!host) throw new Error(nativeText("Indica el host"));
  if (!username) throw new Error(nativeText("Indica el usuario"));
  const secret = draft.authType === "key" ? (draft.key.trim() ? draft.key : "") : draft.password;
  if (!editing && !secret) throw new Error(nativeText("Indica el secreto de autenticación"));
  return {
    name, host, username, authType: draft.authType, ...(port > 0 && port <= 65535 ? { port } : null),
    hasLuxipanel: draft.hasLuxipanel, luxipanelBaseUrl: draft.hasLuxipanel && draft.luxipanelBaseUrl.trim() ? draft.luxipanelBaseUrl.trim() : null,
    enabled: draft.enabled, allowedUserIds: draft.users.split(/[\n,]/).map(id => id.trim()).filter(Boolean),
    ...(secret ? { secret } : null), ...(draft.authType === "key" && draft.passphrase ? { passphrase: draft.passphrase } : null),
  };
}

export function ServerDrawer({ ops, server, language, tokens, onClose, onSaved }: { ops: ServerActions; server?: PanelServer; language: string; tokens: ThemeTokens; onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState(() => draftOf(server));
  const set = (patch: Partial<Draft>) => setDraft(last => ({ ...last, ...patch }));
  const plain = { autoCapitalize: "none", autoCorrect: false } as const;
  const hint = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{text}</Text>;
  return <FormDrawer visible title={server ? nativeText("Editar servidor") : nativeText("Añadir servidor")} language={language} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} onSubmit={async () => {
      await ops.send(server ? "PUT" : "POST", server ? `/api/servers/${encodeURIComponent(server.id)}` : "/api/servers", serverBody(draft, !!server));
      ops.notify(server ? nativeText("Servidor actualizado") : nativeText("Servidor añadido"));
      onSaved(); onClose();
    }} />}>
    <Input label={`${nativeText("Nombre")} *`} value={draft.name} onChangeText={name => set({ name })} placeholder={nativeText("Mi servidor")} maxLength={128} />
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ flex: 2 }}><Input label={`${nativeText("Host o IP")} *`} value={draft.host} onChangeText={host => set({ host })} placeholder="203.0.113.10" {...plain} /></View>
      <View style={{ flex: 1 }}><Input label={nativeText("Puerto")} value={draft.port} onChangeText={port => set({ port })} placeholder="22" keyboardType="number-pad" /></View>
    </View>
    <Input label={`${nativeText("Usuario")} *`} value={draft.username} onChangeText={username => set({ username })} placeholder="root" {...plain} />
    <Field label={nativeText("Tipo de autenticación")}><Select value={draft.authType} onChange={value => set({ authType: value === "password" ? "password" : "key" })} options={[{ value: "key", label: nativeText("Clave SSH") }, { value: "password", label: nativeText("Contraseña") }]} /></Field>
    {draft.authType === "key" ? <>
      <Input label={nativeText("Clave privada SSH")} value={draft.key} onChangeText={key => set({ key })} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" multiline {...plain} />
      <Input label={nativeText("Passphrase de la clave (opcional)")} value={draft.passphrase} onChangeText={passphrase => set({ passphrase })} placeholder="Passphrase" secureTextEntry secureToggle {...plain} />
    </> : <Input label={nativeText("Contraseña")} value={draft.password} onChangeText={password => set({ password })} secureTextEntry secureToggle {...plain} />}
    {server ? hint(nativeText("Déjalo vacío para conservar el secreto actual.")) : null}
    <Checkbox value={draft.hasLuxipanel} label={nativeText("Este servidor también corre LUXIPANEL")} onChange={hasLuxipanel => set({ hasLuxipanel })} />
    {draft.hasLuxipanel ? <>
      <Input label={nativeText("URL base de su LUXIPANEL")} value={draft.luxipanelBaseUrl} onChangeText={luxipanelBaseUrl => set({ luxipanelBaseUrl })} placeholder="https://panel-b.example.com" keyboardType="url" {...plain} />
      {hint(nativeText("Tras guardar, usa la acción 'Emparejar' en la tabla para provisionar la credencial por SSH."))}
    </> : null}
    {/* These two are only in the app. */}
    <Checkbox value={draft.enabled} label={nativeText("Activado")} onChange={enabled => set({ enabled })} />
    <Input label={nativeText("Usuarios autorizados, uno por línea")} value={draft.users} onChangeText={users => set({ users })} multiline {...plain} />
  </FormDrawer>;
}

function FingerprintDrawer({ ops, pending, language, tokens, onClose, onSaved }: { ops: ServerActions; pending: { id: string; fingerprint: string }; language: string; tokens: ThemeTokens; onClose: () => void; onSaved: () => void }) {
  return <FormDrawer visible title={nativeText("Aprobar huella del host")} language={language} onClose={onClose}
    footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Aprobar huella")} onSubmit={async () => {
      await ops.send("POST", `/api/servers/${encodeURIComponent(pending.id)}/fingerprint/approve`, undefined, nativeText("No se pudo aprobar la huella"));
      ops.notify(nativeText("Huella aprobada"));
      onSaved(); onClose();
    }} />}>
    <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{nativeText("Es la primera conexión con este servidor. Verifica que la huella (fingerprint) de la clave del host coincide con la esperada antes de aprobarla.")}</Text>
    <Text selectable style={{ color: tokens.textPrimary, fontFamily: "monospace", fontSize: 12, padding: 10, borderRadius: 6, borderWidth: 1, borderColor: tokens.border, backgroundColor: withAlpha(tokens.textMuted, 0.06) }}>{pending.fingerprint || "—"}</Text>
  </FormDrawer>;
}

/** The panel's own machine has no connection to manage. */
const remote = (server: PanelServer) => !server.isLocal;

export function ServersSection({ list, ops, tokens, language, editing, onEditing }: {
  list: ServerList; ops: ServerActions; tokens: ThemeTokens; language: string; editing: PanelServer | "new" | null; onEditing: (server: PanelServer | "new" | null) => void;
}) {
  const [pending, setPending] = useState<{ id: string; fingerprint: string } | null>(null);
  const path = (server: PanelServer) => `/api/servers/${encodeURIComponent(server.id)}`;
  const reload = () => void list.reload();
  const test = (server: PanelServer) => ops.attempt(async () => {
    ops.notify(nativeText("Probando conexión..."));
    const reply = await sendToServer<{ fingerprint?: string; hostFingerprint?: string }>(ops.panelId, ops.token, "POST", `${path(server)}/test`);
    if (reply.ok) { ops.notify(nativeText("Conexión correcta")); reload(); return; }
    if (reply.status === 409 || `${reply.code} ${reply.error}`.includes("HOST_FINGERPRINT_PENDING_APPROVAL")) {
      setPending({ id: server.id, fingerprint: reply.data?.fingerprint ?? reply.data?.hostFingerprint ?? server.hostFingerprintPending ?? "" });
      return;
    }
    throw new Error(reply.error || nativeText("Falló la conexión"));
  });
  const pair = (server: PanelServer) => {
    if (!server.hasLuxipanel) { ops.notify(nativeText("Marca el servidor como 'corre LUXIPANEL' (editar) antes de emparejar."), true); return; }
    void ops.attempt(async () => {
      ops.notify(nativeText("Emparejando por SSH…"));
      const result = await ops.send<{ verified?: boolean }>("POST", `/api/ai/servers/${encodeURIComponent(server.id)}/pair`, undefined, nativeText("No se pudo emparejar"));
      ops.notify(result?.verified ? nativeText("Emparejado y verificado (MCP activo en el destino)") : nativeText("Credencial provisionada. Activa PANEL_PEER_MCP_ENABLED en el destino para usar MCP."));
      reload();
    });
  };
  const remove = (server: PanelServer) => ops.ask({
    title: nativeText("Eliminar servidor"), message: nativeText("¿Eliminar el servidor {name}? Esta acción no se puede deshacer.", { name: server.name ?? server.host ?? server.id }), confirmLabel: nativeText("Eliminar"),
    run: async () => { await ops.send("DELETE", path(server)); ops.notify(nativeText("Servidor eliminado")); reload(); },
  });
  const status = (server: PanelServer) => server.hostFingerprint ? { label: nativeText("Aprobado"), tone: "success" as const } : server.hostFingerprintPending ? { label: nativeText("Pendiente"), tone: "warning" as const } : { label: nativeText("Sin probar"), tone: "neutral" as const };
  const auth = (server: PanelServer) => server.authType === "password" ? { label: nativeText("Contraseña"), tone: "warning" as const } : { label: nativeText("Clave SSH"), tone: "info" as const };
  const columns: ServerColumn<PanelServer>[] = [
    { id: "name", header: nativeText("Nombre"), width: 170, sortValue: server => server.name ?? server.id, cell: server => server.name ?? server.id },
    { id: "host", header: nativeText("Servidor/Host"), width: 180, sortValue: server => server.host ?? "", cell: server => !server.host ? "—" : server.port ? `${server.host}:${server.port}` : server.host },
    { id: "username", header: nativeText("Usuario"), width: 110, sortValue: server => server.username ?? "", cell: server => server.username ?? "—" },
    { id: "authType", header: nativeText("Autenticación"), width: 130, sortValue: server => auth(server).label, cell: server => <StatusBadge {...auth(server)} /> },
    { id: "status", header: nativeText("Estado"), width: 120, sortValue: server => status(server).label, cell: server => <StatusBadge {...status(server)} /> },
  ];
  const icon = (name: TiName) => <Ti name={name} size={16} />;
  return <>
    <ServerDataTable<PanelServer> settingsId="servers" title={nativeText("Servidores")} columns={columns} rows={list.data ?? []} rowKey={server => server.id} rowName={server => server.name ?? server.id} loading={list.loading}
      rowActions={[
        { id: "test", label: nativeText("Probar"), icon: icon("plug-connected"), applies: remote },
        { id: "pair", label: nativeText("Emparejar"), icon: icon("link"), applies: remote },
        { id: "edit", label: nativeText("Editar"), icon: icon("edit"), applies: remote },
        { id: "delete", label: nativeText("Eliminar"), icon: icon("trash"), danger: true, applies: remote },
      ]}
      onRowAction={(action, server) => { if (action === "test") void test(server); else if (action === "pair") pair(server); else if (action === "edit") onEditing(server); else remove(server); }}
      bulkActions={[
        { id: "test", label: nativeText("Probar"), icon: icon("plug-connected"), applies: remote, run: server => bulkRequest(ops.panelId, ops.token, "POST", `${path(server)}/test`) },
        bulkDelete(server => bulkRequest(ops.panelId, ops.token, "DELETE", path(server)), remote),
      ]}
      onBulkDone={reload} />
    {editing ? <ServerDrawer ops={ops} server={editing === "new" ? undefined : editing} language={language} tokens={tokens} onClose={() => onEditing(null)} onSaved={reload} /> : null}
    {pending ? <FingerprintDrawer ops={ops} pending={pending} language={language} tokens={tokens} onClose={() => setPending(null)} onSaved={reload} /> : null}
  </>;
}
