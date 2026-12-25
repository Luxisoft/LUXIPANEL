// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox, DialogFooter, Field, InfoBox } from "../../../components/server/Form";
import type { ServerActions } from "../../../components/server/use-server-actions";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { useServerResource } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { exportTables, queryOf, type Engine, type TableInfo } from "./database-logic";

/** `prefix` is the one a hosting account must use. */
export function CreateDatabaseDrawer({ visible, onClose, engine, prefix, actions, onCreated }: { visible: boolean; onClose: () => void; engine: Engine; prefix: string; actions: ServerActions; onCreated: (name: string) => unknown }) {
  const [name, setName] = useState("");
  useEffect(() => { if (visible) setName(prefix); }, [visible, prefix]);
  const create = async () => {
    const value = name.trim();
    if (prefix && (!value.startsWith(prefix) || value === prefix)) throw new Error(t("El nombre debe empezar por {prefix}", { prefix }));
    await actions.send("POST", "/api/databases/databases", { engine, name: value }, t("No se pudo crear la base de datos."));
    onClose();
    actions.notify(t("Base de datos creada."));
    await onCreated(value);
  };
  return <FormDrawer visible={visible} onClose={onClose} title={t("Crear base de datos")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Crear")} disabled={!name.trim()} onSubmit={create} />}>
    <Field label={t("Nombre")} hint={prefix ? t("El nombre debe empezar por {prefix} y respetar tu cupo.", { prefix }) : t("Nombre de la nueva base de datos en el servidor activo.")}>
      <Input value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} maxLength={128} />
    </Field>
  </FormDrawer>;
}

export function ExportDrawer({ visible, onClose, engine, database, actions }: { visible: boolean; onClose: () => void; engine: Engine; database: string; actions: ServerActions }) {
  const { panelId, token } = actions;
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [skipped, setSkipped] = useState<string[]>([]), [includeData, setIncludeData] = useState(true);
  const tables = useServerResource<TableInfo[]>(() => callServerApi(panelId, token, "GET", `/api/databases/tables?${queryOf({ engine, database })}`), [panelId, token, engine, database], { enabled: visible });
  useEffect(() => { if (visible) { setSkipped([]); setIncludeData(true); } }, [visible, database]);
  const names = Array.isArray(tables.data) ? tables.data.map(table => table.name) : [], selected = names.filter(name => !skipped.includes(name));
  const download = async () => {
    if (!selected.length) throw new Error(t("Selecciona al menos una tabla"));
    if (!FileSystem.cacheDirectory || !await Sharing.isAvailableAsync()) throw new Error(t("No se puede compartir el archivo en este dispositivo."));
    const response = await callServerApi<string>(panelId, token, "POST", "/api/databases/export", { engine, database, tables: exportTables(names, selected), includeData });
    if (!response.ok || typeof response.data !== "string") throw new Error(response.error ?? t("No se pudo exportar la base de datos."));
    const uri = `${FileSystem.cacheDirectory}${database.replace(/[^A-Za-z0-9_.-]/g, "_")}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.sql`;
    await FileSystem.writeAsStringAsync(uri, response.data);
    await Sharing.shareAsync(uri, { mimeType: "application/sql" });
    onClose();
    actions.notify(t("Exportación descargada"));
  };
  const muted = { color: tokens.textMuted, fontSize: 12 } as const;
  return <FormDrawer visible={visible} onClose={onClose} title={t("Exportar base de datos")} footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={t("Descargar SQL")} disabled={!names.length} onSubmit={download} />}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Text style={{ flex: 1, color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{t("Tablas")}</Text>
      <Checkbox label={t("Todas")} value={!!names.length && selected.length === names.length} onChange={on => setSkipped(on ? [] : names)} /></View>
    {tables.error ? <InfoBox tone="danger">{tables.error}</InfoBox> : null}
    {names.length ? names.map(name => <Checkbox key={name} label={name} value={!skipped.includes(name)} onChange={on => setSkipped(old => on ? old.filter(item => item !== name) : [...old, name])} />)
      : tables.error ? null : <Text style={muted}>{tables.data ? t("Sin tablas.") : t("Cargando tablas…")}</Text>}
    <Checkbox label={t("Incluir datos")} value={includeData} onChange={setIncludeData} />
  </FormDrawer>;
}
