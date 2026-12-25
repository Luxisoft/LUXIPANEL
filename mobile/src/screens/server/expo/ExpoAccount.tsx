// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useContext, useState } from "react";
import { View } from "react-native";
import { callServerApi, serverExpoApi, unwrap } from "../../../api/serverApi";
import { Checkbox, ConfirmDialog, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import { ModuleGrid } from "../../../components/server/ModuleLayouts";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { askAssistant } from "../../../features/assistant/ask-assistant";
import { runServerMutation, useServerResource } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { NativeModuleContext } from "../../main/native-module-visibility";
import { Card, Detail, errorOf, useGet, useKept, useTokens, type Notify } from "../service-bits";
import { hasToken, tokenPreview, type ExpoConfig } from "./expo-types";

type Account = { username?: string | null };
type Quota = { planName?: string | null; remainingBuilds?: number | string | null; concurrencies?: number | string | null; usedBuilds?: number | string | null; buildsThisMonth?: number | string | null };
const userOf = (account: Account | null) => account?.username && account.username !== "desconocido" ? account.username : null;

/** Expo account, build quota and the start of a new app. */
export function ExpoAccount({ panelId, token, config, path, notify, onChanged }: { panelId: string; token: string; config: ExpoConfig | null; path?: string; notify: Notify; onChanged: () => void }) {
  const tokens = useTokens(), context = useContext(NativeModuleContext);
  const connected = !!config && hasToken(config);
  const [editing, setEditing] = useState(false), [creating, setCreating] = useState(false), [testing, setTesting] = useState(false);
  const account = useGet<Account>(panelId, token, "/api/expo/account", connected);
  const readQuota = useServerResource<Quota>(() => callServerApi(panelId, token, "POST", "/api/expo/quota", path ? { path } : {}), [panelId, token, path], { enabled: connected });
  const quota = useKept(readQuota.data, panelId);
  const user = userOf(account.data);
  const heading = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{nativeText(text)}</Text>;
  const muted = { color: tokens.textMuted, fontSize: 13 } as const;
  const test = async () => {
    setTesting(true);
    const response = await callServerApi(panelId, token, "GET", "/api/expo/account");
    setTesting(false);
    const name = userOf(unwrap<Account>(response));
    if (response.ok) void account.reload();
    notify(!response.ok ? response.error || nativeText("No se pudo validar el token") : name ? `${nativeText("Conectado como")} ${name}` : nativeText("Token inválido"), !name);
  };
  const metric = (label: string, value: unknown) => <View key={label} style={{ width: "50%", paddingRight: 8 }}><Detail label={nativeText(label)} value={connected && value !== null && value !== undefined && value !== "" ? String(value) : "—"} /></View>;
  return <>
    {config && !connected ? <InfoBox tone="warn">{nativeText("Configura un token de acceso para empezar")}</InfoBox> : null}
    <ModuleGrid columns={3} breakpoint={1024}>
      <Card>
        {heading("Cuenta de Expo")}
        <Text style={muted}>{!config || connected && account.loading && !account.data ? nativeText("Comprobando cuenta...") : !connected ? nativeText("Configura un token de acceso para empezar")
          : user ? `${nativeText("Conectado como")} ${user}${tokenPreview(config) ? ` · ${tokenPreview(config)}` : ""}` : nativeText("Sin conectar")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button size="sm" icon={<Ti name="key" />} label={nativeText(connected ? "Reemplazar token" : "Configurar token")} onPress={() => setEditing(true)} />
          <Button size="sm" variant="secondary" icon={<Ti name="plug-connected" />} label={nativeText("Probar conexión")} loading={testing} disabled={!connected} onPress={() => void test()} />
          {context?.openModule ? <Button size="sm" variant="ghost" icon={<Ti name="settings" />} label={nativeText("Credenciales")} onPress={() => context.openModule?.("settings", "credentials")} /> : null}
        </View>
      </Card>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>{heading("Cuota de builds")}<Button size="sm" variant="ghost" icon={<Ti name="refresh" />} label={nativeText("Actualizar")} loading={readQuota.loading && !!quota} disabled={!connected} onPress={() => void readQuota.reload()} /></View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>{metric("Plan", quota?.planName)}{metric("Builds restantes", quota?.remainingBuilds)}{metric("Concurrencia", quota?.concurrencies)}{metric("Usados este mes", quota?.buildsThisMonth ?? quota?.usedBuilds)}</View>
        {readQuota.error ? <Text style={{ color: tokens.danger, fontSize: 12 }}>{readQuota.error}</Text> : null}
      </Card>
      <Card>
        {heading("Crear nueva app Expo")}
        <Text style={muted}>{nativeText("El asistente IA generará el proyecto (create-expo-app + eas init) en el servidor conectado.")}</Text>
        <Button size="sm" style={{ alignSelf: "flex-start" }} icon={<Ti name="plus" />} label={nativeText("Crear nueva app")} disabled={!context?.openModule || context.canAsk === false} onPress={() => setCreating(true)} />
      </Card>
    </ModuleGrid>
    {editing ? <TokenDrawer panelId={panelId} token={token} config={config} notify={notify} onClose={() => setEditing(false)} onChanged={() => { setEditing(false); onChanged(); void account.reload(); }} /> : null}
    {creating ? <CreateDrawer onClose={() => setCreating(false)} onStart={prompt => {
      setCreating(false);
      notify(nativeText("Abriendo el asistente IA..."));
      context?.openModule?.("assistant");
      void askAssistant(panelId, token, prompt, "prefill");
    }} /> : null}
  </>;
}

function TokenDrawer({ panelId, token, config, notify, onClose, onChanged }: { panelId: string; token: string; config: ExpoConfig | null; notify: Notify; onClose: () => void; onChanged: () => void }) {
  const [value, setValue] = useState(""), [clearing, setClearing] = useState(false);
  const connected = !!config && hasToken(config);
  const save = async () => {
    const result = await runServerMutation(panelId, token, () => serverExpoApi.setConfig(panelId, token, { token: value.trim() }));
    if (!result.ok) throw errorOf(result.error);
    notify(nativeText("Token guardado"));
    onChanged();
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Conexión con Expo")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Guardar")} disabled={!value.trim()} onSubmit={save} />}>
    <InfoBox tone={connected ? "info" : "warn"}>{connected ? [nativeText("Token configurado"), tokenPreview(config!)].filter(Boolean).join(" · ") : nativeText("Configura un token de acceso para empezar")}</InfoBox>
    <Field label={nativeText("Token de acceso")} hint={nativeText("Crea un token en expo.dev → Account → Access Tokens. Se guarda cifrado en el servidor y nunca se muestra de vuelta.")}>
      <Input value={value} onChangeText={setValue} placeholder={nativeText("Token de acceso de Expo (EXPO_TOKEN)")} autoCapitalize="none" autoCorrect={false} secureTextEntry secureToggle />
    </Field>
    {connected ? <Button variant="danger" icon={<Ti name="trash" />} label={nativeText("Quitar token")} onPress={() => setClearing(true)} /> : null}
    <ConfirmDialog visible={clearing} danger title={nativeText("Quitar token")} message={nativeText("¿Quitar el token de Expo?")} confirmLabel={nativeText("Quitar")} cancelLabel={nativeText("Cancelar")} onCancel={() => setClearing(false)}
      onConfirm={async () => {
        const result = await runServerMutation(panelId, token, () => serverExpoApi.deleteConfig(panelId, token));
        if (!result.ok) throw errorOf(result.error);
        notify(nativeText("Token eliminado"));
        onChanged();
      }} />
  </FormDrawer>;
}

function CreateDrawer({ onClose, onStart }: { onClose: () => void; onStart: (prompt: string) => void }) {
  const tokens = useTokens();
  const [name, setName] = useState(""), [backup, setBackup] = useState(true);
  const start = () => {
    if (!name.trim()) throw errorOf(undefined, "Indica un nombre");
    onStart([nativeText("Crea una nueva app Expo / React Native llamada \"{name}\" en el servidor: ejecuta create-expo-app, configura eas init, y deja el proyecto listo para builds EAS.", { name: name.trim() }),
      backup ? nativeText("Después inicializa un repositorio Git y súbelo como copia de seguridad a GitHub.") : ""].filter(Boolean).join(" "));
  };
  return <FormDrawer visible onClose={onClose} title={nativeText("Crear nueva app Expo")} footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText("Crear con el asistente")} onSubmit={async () => start()} />}>
    <Field label={nativeText("Nombre de la app")}><Input value={name} onChangeText={setName} placeholder={nativeText("mi-app")} autoCapitalize="none" autoCorrect={false} /></Field>
    <Checkbox value={backup} onChange={setBackup} label={nativeText("Crear copia de seguridad en GitHub")} />
    <Text style={{ color: tokens.textMuted, fontSize: 12, marginBottom: 14 }}>{nativeText("Inicializa un repositorio y sube el proyecto a tu cuenta de GitHub.")}</Text>
    <InfoBox tone="info">{nativeText("El asistente IA generará el proyecto (create-expo-app + eas init) en el servidor conectado.")}</InfoBox>
  </FormDrawer>;
}
