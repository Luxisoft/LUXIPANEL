// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { View } from "react-native";
import { callServerApi, serverObsidianApi, unwrap } from "../../../api/serverApi";
import { ConfirmDialog, DialogFooter, Field } from "../../../components/server/Form";
import { FolderPicker } from "../../../components/server/FolderPicker";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { actionIcon, Card, Detail, errorOf, listOf, useGet, useTokens, type Notify } from "../service-bits";
import type { EditorMode, EditorPreferences, Vault } from "./note-tree";

type Session = { panelId: string; token: string };
const Heading = ({ title, hint }: { title: string; hint: string }) => {
  const tokens = useTokens();
  return <View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText(title)}</Text><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText(hint)}</Text></View>;
};

/** Each choice is saved at once for the person's account. */
export function Appearance({ mode, fontSize, saved, onChange }: { mode: EditorMode; fontSize: number; saved: boolean; onChange: (update: EditorPreferences) => void }) {
  const tokens = useTokens();
  return <View style={{ gap: 12 }}>
    <Heading title="Apariencia" hint="Se guarda para tu cuenta en este servidor." />
    <Field label={nativeText("Vista Markdown predeterminada")}><Select value={mode} onChange={value => onChange({ editorMode: value as EditorMode })} options={[{ value: "edit", label: nativeText("Editar") }, { value: "preview", label: nativeText("Vista previa") }, { value: "split", label: nativeText("Dividir") }]} /></Field>
    <Field label={nativeText("Tamaño de texto")}><Select value={String(fontSize)} onChange={value => onChange({ fontSize: Number(value) })} options={["12", "14", "16", "18", "20"].map(value => ({ value, label: `${value} px` }))} /></Field>
    {saved ? <Text accessibilityLiveRegion="polite" style={{ color: tokens.success, fontSize: 12 }}>{nativeText("Guardado")}</Text> : null}
  </View>;
}

export const Shortcuts = () => <View style={{ gap: 12 }}><Heading title="Atajos" hint="Atajos de teclado de este espacio de trabajo." /><Detail label={nativeText("Guardar nota")} value="Ctrl/⌘ + S" mono /><Detail label={nativeText("Enfocar búsqueda")} value="Ctrl/⌘ + K" mono /></View>;

export function Vaults({ panelId, token, vaults, loading, notify, onNew, onOpen, onChanged }: Session & { vaults: Vault[]; loading: boolean; notify: Notify; onNew: () => void; onOpen: (vault: Vault) => void; onChanged: () => void }) {
  const [removing, setRemoving] = useState<Vault | null>(null);
  return <View style={{ gap: 12 }}>
    <Heading title="Bóvedas" hint="Registra y administra vaults de este servidor." />
    <Button size="sm" style={{ alignSelf: "flex-start" }} icon={<Ti name="plus" />} label={nativeText("Nuevo vault")} onPress={onNew} />
    <ServerDataTable title={nativeText("Bóvedas")} rows={vaults} rowKey={vault => vault.id} loading={loading} columns={[
      { id: "name", header: nativeText("Nombre"), cell: vault => vault.name, sortable: true, sortValue: vault => vault.name, hideable: false, width: 150 },
      { id: "path", header: nativeText("Ruta"), cell: vault => vault.path, width: 220 },
      { id: "notes", header: nativeText("Notas"), cell: vault => String(vault.noteCount ?? 0), sortable: true, sortValue: vault => vault.noteCount ?? 0, width: 80 },
      { id: "state", header: nativeText("Estado"), cell: vault => <StatusBadge tone={vault.exists === false ? "warning" : "success"} label={nativeText(vault.exists === false ? "No disponible" : "Disponible")} />, width: 120 },
    ]} filters={[{ id: "search", kind: "search", placeholder: nativeText("Buscar"), match: (vault, query) => `${vault.name} ${vault.path}`.toLowerCase().includes(query) }]}
      rowActions={[{ id: "open", label: nativeText("Abrir"), icon: actionIcon("folder") }, { id: "remove", label: nativeText("Desregistrar"), icon: actionIcon("trash"), danger: true }]} onRowAction={(action, vault) => action === "open" ? onOpen(vault) : setRemoving(vault)} />
    <ConfirmDialog visible={!!removing} danger title={nativeText("Desregistrar vault")} message={nativeText("¿Desregistrar el vault \"{name}\"? Los archivos del servidor NO se borran.", { name: removing?.name ?? "" })} confirmLabel={nativeText("Desregistrar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setRemoving(null)}
      onConfirm={async () => {
        const result = await runServerMutation(panelId, token, () => serverObsidianApi.deleteVault(panelId, token, removing!.id));
        if (!result.ok) throw errorOf(result.error, "No se pudo desregistrar el vault");
        setRemoving(null); notify(nativeText("Vault desregistrado")); onChanged();
      }} />
  </View>;
}

type Written = { written?: string[]; skipped?: string[] };
type Container = { id?: string; kind?: string; name?: string; path?: string };
type Synced = { created?: number; existing?: number; repos?: number; projects?: number; chats?: number };
const KINDS: Record<string, string> = { repo: "Repositorio", project: "Proyecto", chat: "Chat" };

/** Context files for AI agents and the vaults kept for repositories, projects and chats. */
export function AiIntegration({ panelId, token, vault, notify, onChanged }: Session & { vault: Vault | null; notify: Notify; onChanged: () => void }) {
  const tokens = useTokens(), context = useContext(NativeModuleContext);
  const [busy, setBusy] = useState(""), [skipped, setSkipped] = useState<string[] | null>(null);
  const containers = useGet<Container[]>(panelId, token, "/api/obsidian/containers");
  const prepare = async (overwrite: boolean) => {
    setBusy("prepare");
    const response = await callServerApi(panelId, token, "POST", `/api/obsidian/vaults/${encodeURIComponent(vault!.id)}/assistant-context`, overwrite ? { overwrite } : {});
    setBusy("");
    if (!response.ok) { notify(response.error || nativeText("No se pudo preparar el contexto IA"), true); return; }
    const data = unwrap<Written>(response), written = listOf(data?.written), existing = listOf(data?.skipped);
    if (!overwrite && !written.length && existing.length) { setSkipped(existing); return; }
    finish(written, existing);
  };
  const finish = (written: string[], existing: string[]) => {
    setSkipped(null);
    notify(written.length ? nativeText("Contexto IA escrito: {written}", { written: written.join(", ") }) : nativeText("Sin cambios (ya existían: {skipped})", { skipped: existing.join(", ") || "—" }));
    if (!context?.openModule || context.canAsk === false) return;
    context.openModule("assistant");
    void askAssistant(panelId, token, nativeText("Acabo de preparar el contexto IA para mi vault de Obsidian \"{vaultName}\" (ruta del vault en el servidor: {vaultPath}).\n\nArchivos de contexto escritos: {written}.\nArchivos ya existentes (sin cambios): {skipped}.\n\nEcha un vistazo a esos archivos si quieres entender cómo está organizado el vault y el resto del proyecto, y proponme qué hacer a continuación. No apliques cambios sin mi confirmación.",
      { vaultName: vault!.name, vaultPath: vault!.path, written: written.join(", ") || "—", skipped: existing.join(", ") || "—" }), "prefill");
  };
  const sync = async () => {
    setBusy("sync");
    const response = await callServerApi(panelId, token, "POST", "/api/obsidian/containers/sync", {});
    setBusy("");
    if (!response.ok) { notify(response.error || nativeText("No se pudieron sincronizar los contenedores"), true); return; }
    const data = unwrap<Synced>(response);
    notify(data ? nativeText("Creados {created} · existentes {existing} · repos {repos} · proyectos {projects} · chats {chats}", { created: data.created ?? 0, existing: data.existing ?? 0, repos: data.repos ?? 0, projects: data.projects ?? 0, chats: data.chats ?? 0 }) : nativeText("Contenedores sincronizados"));
    void containers.reload(); onChanged();
  };
  return <View style={{ gap: 12 }}>
    <Heading title="Integración IA" hint="Prepara archivos de contexto y sincroniza contenedores." />
    <Button variant="secondary" icon={<Ti name="sparkles" />} label={nativeText("Preparar para agentes IA")} loading={busy === "prepare"} disabled={!vault || vault.exists === false} onPress={() => void prepare(false)} />
    <Button variant="secondary" icon={<Ti name="folders" />} label={nativeText("Sincronizar contenedores")} loading={busy === "sync"} onPress={() => void sync()} />
    {containers.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{containers.error}</Text> : null}
    {listOf(containers.data).map((item, index) => <Card key={item.id ?? item.path ?? index}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{item.name ?? "—"}</Text><StatusBadge label={nativeText(KINDS[item.kind ?? ""] ?? item.kind ?? "—")} /></View>
      {item.path ? <Text selectable style={{ color: tokens.textMuted, fontSize: 11, fontFamily: "monospace" }}>{item.path}</Text> : null}
    </Card>)}
    <ConfirmDialog visible={!!skipped} title={nativeText("Sobrescribir contexto")} message={nativeText("Los archivos de contexto ya existen ({skipped}). ¿Sobrescribirlos?", { skipped: skipped?.join(", ") ?? "" })} confirmLabel={nativeText("Sobrescribir")} cancelLabel={nativeText("Cancelar")} onCancel={() => finish([], skipped ?? [])} onConfirm={() => prepare(true)} />
  </View>;
}

export function VaultDrawer({ panelId, token, notify, onClose, onSaved }: Session & { notify: Notify; onClose: () => void; onSaved: (id?: string) => void }) {
  const [name, setName] = useState(""), [path, setPath] = useState(""), [mode, setMode] = useState("create"), [browsing, setBrowsing] = useState(false);
  const save = async () => {
    if (!name.trim() || !path.trim()) throw errorOf(undefined, "Nombre y ruta son obligatorios");
    if (!path.trim().startsWith("/")) throw errorOf(undefined, "La ruta debe ser absoluta (empezar por /)");
    let id: string | undefined;
    const result = await runServerMutation(panelId, token, async () => {
      const response = await serverObsidianApi.createVault(panelId, token, { name: name.trim(), path: path.trim(), mode });
      id = unwrap<Vault>(response)?.id;
      return response;
    });
    if (!result.ok) throw errorOf(result.error, "No se pudo crear el vault");
    notify(nativeText(mode === "create" ? "Vault creado" : "Vault registrado"));
    onSaved(id);
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Nuevo vault")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} onSubmit={save} />}>
    <Field label={nativeText("Nombre")}><Input value={name} onChangeText={setName} placeholder={nativeText("Mi vault")} /></Field>
    <Field label={nativeText("Ruta absoluta en el servidor")}><Input value={path} onChangeText={setPath} placeholder="/home/usuario/vaults/mi-vault" autoCapitalize="none" autoCorrect={false} /></Field>
    <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start", marginBottom: 14 }} icon={<Ti name="folder-search" />} label={nativeText("Explorar")} onPress={() => setBrowsing(true)} />
    <Field label={nativeText("Modo")} hint={nativeText(mode === "create" ? "Crea la carpeta del vault (y su marcador .obsidian) en el servidor." : "Usa una carpeta de vault que ya existe en el servidor.")}>
      <Select value={mode} onChange={setMode} options={[{ value: "create", label: nativeText("Crear carpeta nueva") }, { value: "register", label: nativeText("Registrar carpeta existente") }]} />
    </Field>
    <FolderPicker visible={browsing} title={nativeText("Seleccionar carpeta")} panelId={panelId} token={token} initialPath={path.startsWith("/") ? path : "/"} onClose={() => setBrowsing(false)} onPick={setPath} />
  </FormDrawer>;
}
