// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { callServerApi } from "../../../api/serverApi";
import { DialogFooter, Field } from "../../../components/server/Form";
import { ServerDataTable } from "../../../components/server/ServerDataTable";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Ti } from "../../../features/app/Ti";
import { runServerMutation } from "../../../hooks/useServerApi";
import { nativeText } from "../../../i18n/native-text";
import { clearSavedChanges } from "../../../lib/unsaved-changes";
import { Card, errorOf, useTokens, type Notify } from "../service-bits";
import { toneOf } from "./ExpoBuilds";
import { storeRows, type ExpoProject, type ExpoStoreCredentials } from "./expo-types";

const MAX_BYTES = 64 * 1024;
/** Text of a small credential file; it is not copied to the app cache. */
async function pickText(type: string): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({ type, multiple: false, copyToCacheDirectory: false });
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;
  if ((asset.size ?? 0) > MAX_BYTES) throw errorOf(undefined, "El archivo es demasiado grande.");
  return { name: asset.name, text: await FileSystem.readAsStringAsync(asset.uri) };
}

/** Store credentials of the project: where they are, and the forms that upload them. */
export function ExpoStores({ panelId, token, project, credentials, loading, notify, onSaved, onWebhook, onDevice }: {
  panelId: string; token: string; project: ExpoProject; credentials: ExpoStoreCredentials | null; loading: boolean; notify: Notify; onSaved: () => void; onWebhook: () => void; onDevice: () => void;
}) {
  const tokens = useTokens();
  const [pasting, setPasting] = useState<"google" | "apple" | null>(null), [busy, setBusy] = useState("");
  const [issuerId, setIssuerId] = useState(""), [keyId, setKeyId] = useState(""), [key, setKey] = useState<{ name: string; text: string } | null>(null);
  const send = async (store: "google" | "apple", body: Record<string, string>) => {
    const result = await runServerMutation(panelId, token, () => callServerApi(panelId, token, "POST", `/api/expo/credentials/${store}`, { path: project.path, ...body }));
    if (!result.ok) throw errorOf(result.error);
    notify(nativeText("Credenciales guardadas"));
    onSaved();
  };
  const run = async (name: string, task: () => Promise<void>) => {
    setBusy(name);
    try { await task(); } catch (error) { notify(error instanceof Error ? error.message : nativeText("No se pudo completar la operación."), true); }
    setBusy("");
  };
  const google = (json: string) => {
    try { JSON.parse(json); } catch { throw errorOf(undefined, "El JSON no es válido."); }
    return send("google", { serviceAccountJson: json });
  };
  const saveApple = async () => {
    if (!issuerId.trim() || !keyId.trim()) throw errorOf(undefined, "Indica Issuer ID y Key ID");
    if (!key) throw errorOf(undefined, "Selecciona el archivo .p8 de la Clave API");
    await send("apple", { issuerId: issuerId.trim(), keyId: keyId.trim(), p8: key.text });
    clearSavedChanges(panelId);
    setIssuerId(""); setKeyId(""); setKey(null);
  };
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
  const title = (text: string) => <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{nativeText(text)}</Text>;
  return <>
    <ServerDataTable settingsId="stores" title={nativeText("Cuentas de tiendas")} rows={storeRows(credentials)} rowKey={item => item.id} loading={loading} columns={[
      { id: "platform", header: nativeText("Plataforma"), cell: item => item.platform, sortable: true, sortValue: item => item.platform, hideable: false, width: 150 },
      { id: "source", header: nativeText("Fuente"), cell: item => <StatusBadge tone={toneOf(item.kind)} label={item.source} />, sortable: true, sortValue: item => item.source, width: 110 },
      { id: "detail", header: nativeText("Detalle"), cell: item => item.detail, width: 240 },
      { id: "updated", header: nativeText("Actualizado"), cell: item => item.updatedAt?.slice(0, 10) ?? "—", sortable: true, sortValue: item => item.updatedAt ?? "", width: 120 },
    ]} />
    <Card>
      {title("Google Play (cuenta de servicio)")}
      <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{nativeText("Sube el JSON de la cuenta de servicio de Google Play.")}</Text>
      <View style={row}>
        <Button size="sm" icon={<Ti name="upload" />} label={nativeText("Subir JSON")} loading={busy === "google"} onPress={() => void run("google", async () => { const file = await pickText("application/json"); if (file) await google(file.text); })} />
        <Button size="sm" variant="ghost" label={nativeText("Pegar contenido")} onPress={() => setPasting("google")} />
      </View>
    </Card>
    <Card>
      {title("Apple App Store Connect")}
      <Field label={nativeText("Issuer ID")}><Input value={issuerId} onChangeText={setIssuerId} autoCapitalize="none" autoCorrect={false} /></Field>
      <Field label={nativeText("Key ID")}><Input value={keyId} onChangeText={setKeyId} autoCapitalize="none" autoCorrect={false} /></Field>
      <View style={row}>
        <Button size="sm" variant="secondary" icon={<Ti name="upload" />} label={nativeText("Subir .p8")} onPress={() => void run("p8", async () => { const file = await pickText("*/*"); if (file) setKey(file); })} />
        <Button size="sm" variant="ghost" label={nativeText("Pegar contenido")} onPress={() => setPasting("apple")} />
      </View>
      {key ? <Text style={{ color: tokens.success, fontSize: 12 }}>{key.name || nativeText(".p8 cargado")}</Text> : null}
      <Button size="sm" style={{ alignSelf: "flex-start" }} icon={<Ti name="device-floppy" />} label={nativeText("Guardar credenciales")} loading={busy === "apple"} onPress={() => void run("apple", saveApple)} />
    </Card>
    <View style={row}>
      <Button size="sm" variant="secondary" icon={<Ti name="webhook" />} label={nativeText("Webhook")} onPress={onWebhook} />
      <Button size="sm" variant="secondary" icon={<Ti name="device-mobile" />} label={nativeText("Registrar dispositivo")} onPress={onDevice} />
    </View>
    {pasting ? <PasteDrawer store={pasting} onClose={() => setPasting(null)} onText={async text => { if (pasting === "google") await google(text); else setKey({ name: "", text }); setPasting(null); }} /> : null}
  </>;
}

function PasteDrawer({ store, onClose, onText }: { store: "google" | "apple"; onClose: () => void; onText: (text: string) => Promise<void> }) {
  const [text, setText] = useState("");
  return <FormDrawer visible onClose={onClose} title={nativeText(store === "google" ? "Google Play (cuenta de servicio)" : "Clave .p8 (AuthKey)")}
    footer={<DialogFooter onCancel={onClose} cancelLabel={nativeText("Cancelar")} submitLabel={nativeText(store === "google" ? "Guardar" : "Usar")} disabled={!text.trim()} onSubmit={() => onText(text.trim())} />}>
    <Input value={text} onChangeText={setText} placeholder={store === "google" ? "{ \"type\": \"service_account\", … }" : "-----BEGIN PRIVATE KEY-----"} autoCapitalize="none" autoCorrect={false} multiline style={{ minHeight: 160 }} />
  </FormDrawer>;
}
