// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { uploadServerFile } from "../../../api/serverApi";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { localizeServerError } from "../../../lib/server-error-localization";
import { IconAction, useModuleText } from "../module-kit";
import { fmtBytes, query } from "./files-types";
import type { Notify, Panel } from "./files-ui";

export type UploadItem = { name: string; size?: number; state: "pending" | "sending" | "done" | "failed"; error?: string };

/** Several files, one after another; one that fails does not stop the rest. */
export function useUploads({ panelId, token, notify, onDone }: Panel & { notify: Notify; onDone: (dir: string) => void }) {
  const { t } = useModuleText();
  const [items, setItems] = useState<UploadItem[]>([]), busy = useRef(false);
  const start = useCallback(async (dir: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: true });
      if (picked.canceled || !picked.assets?.length) return;
      const files = picked.assets, mark = (index: number, change: Partial<UploadItem>) => setItems(old => old.map((item, at) => at === index ? { ...item, ...change } : item));
      setItems(files.map(file => ({ name: file.name, size: file.size, state: "pending" })));
      let ok = 0;
      for (const [index, file] of files.entries()) {
        mark(index, { state: "sending" });
        const reply = await uploadServerFile(panelId, token, `/api/files/upload?${query({ dest: dir, filename: file.name })}`, { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" }).catch(cause => ({ ok: false, error: String(cause) }));
        if (reply.ok) { ok++; mark(index, { state: "done" }); } else mark(index, { state: "failed", error: localizeServerError(reply.error ?? "") });
      }
      notify(ok === files.length ? t("{n} archivo(s) subido(s)", { n: ok }) : t("{ok}/{total} subido(s)", { ok, total: files.length }), ok < files.length);
      onDone(dir);
    } catch (cause) { notify(cause instanceof Error ? cause.message : String(cause), true); }
    finally { busy.current = false; }
  }, [panelId, token, notify, onDone, t]);
  return { items, start, clear: () => setItems([]) };
}

export function UploadProgress({ items, onClose }: { items: UploadItem[]; onClose: () => void }) {
  const { t, tokens } = useModuleText();
  if (!items.length) return null;
  const working = items.some(item => item.state === "pending" || item.state === "sending");
  return <View accessibilityLiveRegion="polite" style={{ borderBottomWidth: 1, borderColor: tokens.border, paddingLeft: 14, paddingBottom: 8 }}>
    <View style={{ flexDirection: "row", alignItems: "center" }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 13, fontWeight: "600" }}>{t("Subida de archivos")}</Text>{working ? <View style={{ height: 40 }} /> : <IconAction icon="x" label={t("Cerrar progreso")} onPress={onClose} />}</View>
    {items.slice(0, 50).map((item, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28, paddingRight: 14 }}>
      <Ti name={item.state === "done" ? "check" : item.state === "failed" ? "alert-triangle" : "upload"} size={14} color={item.state === "done" ? tokens.success : item.state === "failed" ? tokens.danger : tokens.textMuted} />
      <Text numberOfLines={1} style={{ flex: 1, color: tokens.textSecondary, fontSize: 12 }}>{item.name}{item.size ? ` · ${fmtBytes(item.size)}` : ""}</Text>
      <Text numberOfLines={1} style={{ maxWidth: "50%", color: item.state === "failed" ? tokens.danger : tokens.textMuted, fontSize: 11 }}>{item.state === "pending" ? t("Pendiente") : item.state === "sending" ? t("Subiendo…") : item.state === "done" ? t("Listo") : item.error || t("Error")}</Text>
    </View>)}
  </View>;
}
