// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Image, Pressable, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { callServerApi, uploadServerFile } from "../../../api/serverApi";
import { DialogFooter, Field } from "../../../components/server/Form";
import { ModuleLoading } from "../../../components/server/ModuleLoading";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Select } from "../../../components/ui/Select";
import { Ti } from "../../../features/app/Ti";
import { useServerResource } from "../../../hooks/useServerApi";
import { getMessages } from "../../../i18n";
import { nativeText } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { withAlpha, type ThemeTokens } from "../../../theme/colors";
import { brandingSource } from "./branding-image";
import { fmtBytes, type ImageEntry } from "./settings-types";

const MAX_BYTES = 5 * 1024 * 1024;

/** Picks an image of the phone and leaves it in the panel's public folder. Returns its address, or null if cancelled. */
export async function uploadBrandingImage(panelId: string, token: string): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "image/*", copyToCacheDirectory: true, multiple: false });
  const file = picked.canceled ? undefined : picked.assets?.[0];
  if (!file) return null;
  if ((file.size ?? 0) > MAX_BYTES) throw new Error(nativeText("La imagen excede 5MB"));
  const reply = await uploadServerFile(panelId, token, "/api/admin/branding/upload", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" });
  const body = reply.data as { url?: string; error?: string; data?: { url?: string } } | undefined;
  const url = body?.data?.url ?? body?.url;
  if (!reply.ok || !url) throw new Error(body?.error || reply.error || nativeText("Error al subir imagen"));
  return url;
}

/** Images already on the panel. Touching one makes it the logo; the tag gives it another use. */
export function ImageLibrary({ ops, tokens, language, selected, onPick, onAssign, onClose }: {
  ops: ServerActions; tokens: ThemeTokens; language: string; selected: string; onPick: (url: string) => void; onAssign: (key: string, url: string) => void; onClose: () => void;
}) {
  const t = getMessages(language).serverSettings.appearance;
  const images = useServerResource<ImageEntry[]>(() => callServerApi(ops.panelId, ops.token, "GET", "/api/admin/branding/images"), [ops.panelId, ops.token]);
  const [assigning, setAssigning] = useState<ImageEntry | null>(null);
  const [target, setTarget] = useState("layout_logo_primary");
  const upload = () => ops.attempt(async () => {
    const url = await uploadBrandingImage(ops.panelId, ops.token);
    if (!url) return;
    ops.notify(nativeText("Imagen subida correctamente"));
    onPick(url);
  });
  const muted = (text: string) => <Text style={{ color: tokens.textMuted, fontSize: 13 }}>{text}</Text>;
  return <>
    <FormDrawer visible title={nativeText("Elegir imagen")} language={language} onClose={onClose}>
      {muted(nativeText("Imágenes disponibles en la carpeta pública del frontend."))}
      <Button size="sm" variant="secondary" style={{ alignSelf: "flex-start" }} label={nativeText("Subir nueva imagen")} icon={<Ti name="upload" size={15} />} loading={ops.busy} onPress={() => void upload()} />
      {images.error ? <Text style={{ color: tokens.danger, fontSize: 13 }}>{localizeServerError(images.error)}</Text> : !images.data ? <ModuleLoading /> : !images.data.length ? muted(nativeText("No hay imágenes en la carpeta pública."))
        : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{images.data.map(image => <View key={image.url} style={{ width: "47%", borderRadius: 10, borderWidth: 1, padding: 8, gap: 6, borderColor: image.url === selected ? tokens.brand : tokens.border }}>
          <Pressable accessibilityRole="button" accessibilityLabel={image.name} accessibilityState={{ selected: image.url === selected }} onPress={() => onPick(image.url)} style={{ gap: 6 }}>
            <View style={{ height: 64, borderRadius: 8, backgroundColor: withAlpha(tokens.textMuted, 0.08) }}><Image source={brandingSource(ops.panelId, image.previewUrl ?? image.url)} resizeMode="contain" style={{ width: "100%", height: 64 }} /></View>
            <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: "600" }}>{image.name}</Text>
          </Pressable>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{image.size != null ? fmtBytes(image.size) : ""}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${t.assignTitle}: ${image.name}`} hitSlop={8} onPress={() => setAssigning(image)}><Ti name="photo" size={17} color={tokens.textMuted} /></Pressable>
          </View>
        </View>)}</View>}
    </FormDrawer>
    {assigning ? <FormDrawer visible title={t.assignTitle} language={language} onClose={() => setAssigning(null)}
      footer={<DialogFooter onCancel={() => setAssigning(null)} cancelLabel={t.cancel} submitLabel={t.assign} onSubmit={() => { onAssign(target, assigning.url); setAssigning(null); }} />}>
      <Field label={assigning.name}><Text selectable style={{ color: tokens.textSecondary, fontSize: 12, fontFamily: "monospace" }}>{assigning.url}</Text></Field>
      <Field label={t.assignTargetLabel}><Select value={target} onChange={setTarget} options={[
        { value: "layout_logo_primary", label: t.targetLogoPrimary }, { value: "layout_logo_sidebar", label: t.targetLogoSidebar }, { value: "layout_logo_login", label: t.targetLogoLogin },
        { value: "layout_logo_footer", label: t.targetLogoFooter }, { value: "layout_favicon", label: t.targetFavicon },
      ]} /></Field>
    </FormDrawer> : null}
  </>;
}
