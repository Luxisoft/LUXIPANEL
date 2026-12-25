// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Field } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { localizeServerError } from "../../../lib/server-error-localization";
import { getThemeTokens } from "../../../theme/colors";
import { FolderDrawer } from "./FolderDrawer";

export type BackupConfig = { localDir?: string; defaultRetainCount?: number };
type Preview = { currentDir: string; localDir: string; deleteCount: number; destinationCount: number };

/** Folder and default retention of the local copies, saved together. Moving the folder deletes the old copies, so it asks. */
export function LocalSettings({ config, error, actions, onSaved }: { config: BackupConfig | null; error?: string | null; actions: ServerActions; onSaved: () => unknown }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [dir, setDir] = useState<string | null>(null), [retain, setRetain] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; failed?: boolean } | null>(null), [browsing, setBrowsing] = useState(false);
  useEffect(() => { setDir(null); setRetain(null); setStatus(null); }, [actions.panelId]);
  const savedDir = config?.localDir ?? "", savedRetain = String(config?.defaultRetainCount ?? "");
  const folder = dir ?? savedDir, count = retain ?? savedRetain;
  const newDir = !!config && folder !== savedDir, newCount = !!config && count !== savedRetain, valid = Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 365;
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;

  const finish = async (moved?: Preview) => {
    if (moved) {
      await actions.send("POST", "/api/backups/config/directory", { localDir: moved.localDir, expectedOldDir: moved.currentDir, expectedDeleteCount: moved.deleteCount, confirmDelete: true }, t("No se pudo cambiar la carpeta."));
      setDir(null);
    }
    if (newCount) { await actions.send("PUT", "/api/backups/config", { defaultRetainCount: Number(count) }, t("Error al guardar configuración de backups")); }
    await onSaved();
    setDir(null); setRetain(null); setStatus({ text: t("Configuración guardada.") });
  };
  const save = () => actions.attempt(async () => {
    setStatus({ text: t("Guardando…") });
    try {
      if (!newDir) { await finish(); return; }
      const preview = await actions.send<Preview>("POST", "/api/backups/config/directory/preview", { localDir: folder }, t("No se pudo revisar la carpeta."));
      if (!preview) throw new Error(t("No se pudo revisar la carpeta."));
      if (preview.destinationCount > 0) throw new Error(t("La carpeta nueva ya contiene backups de LUXIPANEL."));
      setStatus(null);
      actions.ask({ title: t("Cambiar carpeta de backups"), confirmLabel: t("Continuar"), run: () => finish(preview),
        message: t("Se eliminarán {count} copias locales de {path}. Las copias S3/R2 se conservarán. ¿Cambiar la carpeta?", { count: preview.deleteCount, path: preview.currentDir }) });
    } catch (cause) { setStatus({ text: cause instanceof Error ? localizeServerError(cause.message) : t("Error al guardar configuración de backups"), failed: true }); }
  });
  const pending = newDir || newCount;
  const shown = !valid && config ? { text: t("Elige entre 1 y 365 copias."), failed: true } : pending && !actions.busy && !status?.failed ? { text: t("Hay cambios sin guardar.") } : status;
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 4 }}><Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: "700" }}>{t("Destino local")}</Text><Text style={muted}>{t("Aquí se guardan las copias locales de este servidor.")}</Text></View>
    {config ? <View>
      <Field label={t("Directorio de backups local")} hint={t("Al cambiar la carpeta se eliminarán las copias locales anteriores, después de tu confirmación.")}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}><Input value={folder} editable={false} placeholder="/var/backups/luxipanel" /></View>
          <Button size="sm" variant="secondary" label={t("Examinar")} disabled={actions.busy} onPress={() => setBrowsing(true)} />
        </View>
      </Field>
      <Field label={t("Copias locales a conservar por defecto")} hint={t("Para copias manuales y nuevas programaciones. Las existentes conservan su propio límite.")}>
        <Input value={count} onChangeText={value => { setRetain(value.replace(/\D/g, "")); setStatus(null); }} keyboardType="number-pad" />
      </Field>
      <Button label={t("Guardar cambios")} loading={actions.busy} disabled={!pending || !valid} onPress={() => void save()} />
      {shown ? <Text accessibilityRole={shown.failed ? "alert" : undefined} style={{ marginTop: 8, fontSize: 12, color: shown.failed ? tokens.danger : tokens.textMuted }}>{shown.text}</Text> : null}
    </View> : <Text style={muted}>{error ? t("No se pudo cargar la configuración del servidor.") : t("Cargando configuración…")}</Text>}
    <FolderDrawer visible={browsing} onClose={() => setBrowsing(false)} panelId={actions.panelId} token={actions.token} initialPath={folder || "/"} onPick={([path]) => { setDir(path); setStatus(null); }} />
  </View>;
}
