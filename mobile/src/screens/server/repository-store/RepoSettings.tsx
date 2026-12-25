// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox, Field } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { Card, useGet, useTokens } from "../service-bits";
import { SORTS, VALID_NAME, type Preferences } from "./repo-query";

type Session = { panelId: string; token: string };
const TRANSPORTS = [{ value: "https", label: "HTTPS" }, { value: "ssh", label: "SSH" }];
export const TransportSelect = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => <Select value={value} options={TRANSPORTS} onChange={onChange} />;

function Heading({ title, hint }: { title: string; hint: string }) {
  const tokens = useTokens();
  return <View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText(title)}</Text><Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText(hint)}</Text></View>;
}

/** Catalogue or cloning preferences: each page saves the whole set with its changes. */
export function RepoPreferences({ panelId, token, part, preferences, onSaved }: Session & { part: "catalog" | "cloning"; preferences: Preferences; onSaved: () => Promise<void> }) {
  const tokens = useTokens();
  const [draft, setDraft] = useState<Partial<Preferences>>({});
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const values = { ...preferences, ...draft };
  const set = (patch: Partial<Preferences>) => setDraft(old => ({ ...old, ...patch }));
  const pick = (key: "defaultTab" | "sort", label: string, options: [string, string][]) => <Field label={nativeText(label)}><Select value={values[key]} onChange={value => set({ [key]: value })} options={options.map(([value, text]) => ({ value, label: nativeText(text) }))} /></Field>;
  const save = async () => {
    setBusy(true);
    const { defaultTab, sort, pageSize, showArchived, cloneParent, transport } = values;
    const response = await callServerApi(panelId, token, "PATCH", "/api/repository-store/preferences", { defaultTab, sort, pageSize, showArchived, cloneParent: cloneParent.trim(), transport });
    if (response.ok) { await onSaved(); clearSavedChanges(panelId); setDraft({}); }
    setBusy(false);
    setMessage(response.ok ? nativeText("Configuración guardada") : response.error || nativeText("No se pudo guardar"));
  };
  return <View style={{ gap: 12 }}>
    {part === "catalog" ? <>
      <Heading title="Vista del catálogo" hint="Elige cómo se abre y ordena el catálogo en este servidor." />
      {pick("defaultTab", "Pestaña inicial", [["all", "Todos"], ["saved", "Guardados"], ["cloned", "Clonados"], ["update", "Actualizaciones"]])}
      {pick("sort", "Orden inicial", SORTS)}
      <Field label={nativeText("Resultados por página")}><Select value={String(values.pageSize)} onChange={value => set({ pageSize: Number(value) })} options={["24", "36", "60"].map(value => ({ value, label: value }))} /></Field>
      <Checkbox value={values.showArchived} onChange={showArchived => set({ showArchived })} label={nativeText("Mostrar repositorios archivados")} />
    </> : <>
      <Heading title="Clonación" hint="Define dónde se crean las copias y qué conexión se usa por defecto." />
      <Field label={nativeText("Carpeta principal en este servidor")}><Input value={values.cloneParent} onChangeText={cloneParent => set({ cloneParent })} placeholder="/var/www" autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={nativeText("Método preferido")}><TransportSelect value={values.transport} onChange={transport => set({ transport })} /></Field>
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Clonar crea una carpeta nueva. Desvincular solo quita el registro del catálogo; nunca borra los archivos.")}</Text>
    </>}
    <Button label={nativeText("Guardar configuración")} loading={busy} onPress={() => void save()} />
    {message ? <Text accessibilityRole="alert" style={{ color: tokens.textMuted, fontSize: 12 }}>{message}</Text> : null}
  </View>;
}

/** Registers a Git folder that is already on the server. */
export function LinkExisting({ panelId, token, onLinked }: Session & { onLinked: () => Promise<void> }) {
  const tokens = useTokens();
  const [fullName, setFullName] = useState(""), [path, setPath] = useState("");
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const link = async () => {
    if (!VALID_NAME.test(fullName.trim())) { setMessage(nativeText("Usa owner/repo.")); return; }
    setBusy(true);
    const response = await callServerApi(panelId, token, "POST", "/api/repository-store/clones/link", { fullName: fullName.trim(), path: path.trim() });
    setBusy(false);
    setMessage(response.ok ? nativeText("Copia vinculada") : response.error || nativeText("No se pudo vincular"));
    if (response.ok) { clearSavedChanges(panelId); setFullName(""); setPath(""); void onLinked(); }
  };
  return <View style={{ gap: 12 }}>
    <Heading title="Vincular una copia existente" hint="Registra una carpeta Git que ya está en este servidor. Se verificará que su origen coincida con el repositorio." />
    <Field label={nativeText("Repositorio")}><Input value={fullName} onChangeText={setFullName} placeholder="owner/repo" autoCapitalize="none" autoCorrect={false} /></Field>
    <Field label={nativeText("Ruta de la carpeta")}><Input value={path} onChangeText={setPath} placeholder="/var/www/repo" autoCapitalize="none" autoCorrect={false} /></Field>
    <Button variant="secondary" label={nativeText("Vincular")} loading={busy} disabled={!fullName.trim() || !path.trim()} onPress={() => void link()} />
    {message ? <Text accessibilityRole="alert" style={{ color: tokens.textMuted, fontSize: 12 }}>{message}</Text> : null}
  </View>;
}

export type GitTools = { git?: { installed?: boolean; version?: string }; sshKeys?: unknown[]; gh?: { authenticated?: boolean } };
export type TokenState = { tokenConfigured?: boolean; tokenValid?: boolean };
/** Access to GitHub and the Git tools of the server; the token itself is managed in Settings. */
export function Connection({ panelId, token, onManage }: Session & { onManage?: () => void }) {
  const tokens = useTokens();
  const config = useGet<TokenState>(panelId, token, "/api/repository-store/config");
  const tools = useGet<GitTools>(panelId, token, "/api/files/git/detect");
  const access = !config.data ? config.error ? "No se pudo consultar el token" : "Consultando token…" : config.data.tokenValid === false ? "El token de catálogo fue rechazado por GitHub" : config.data.tokenConfigured ? "Token de catálogo configurado" : "Sin token de catálogo";
  const git = tools.data?.git?.installed ? nativeText("{version} · SSH: {count} llaves · gh: {status}", { version: tools.data.git.version ?? "", count: tools.data.sshKeys?.length ?? 0, status: nativeText(tools.data.gh?.authenticated ? "conectado" : "sin sesión") })
    : nativeText(tools.loading && !tools.data ? "Consultando Git y SSH…" : "Sin permiso Git de Archivos o conexión Git no disponible");
  return <View style={{ gap: 12 }}>
    <Heading title="Conexión" hint="Comprueba el acceso a GitHub y las herramientas Git del servidor." />
    <Card><Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{nativeText(access)}</Text><Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{git}</Text></Card>
    {onManage ? <Button variant="secondary" label={nativeText("Gestionar token y credenciales en Ajustes")} onPress={onManage} /> : null}
  </View>;
}
