// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { callServerApi } from "../../../api/serverApi";
import { Checkbox } from "../../../components/server/Form";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { useServerResource, type ServerLoadState } from "../../../hooks/useServerApi";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { IconAction } from "../module-kit";
import { ENGINES_DOWN, isPicking, sameDb, type DbGroup, type DbSelection, type SourcesDraft } from "./backup-logic";
import { FolderDrawer } from "./FolderDrawer";

export const useBackupDatabases = (panelId: string, token: string, draft: SourcesDraft, open: boolean) =>
  useServerResource<DbGroup[]>(() => callServerApi(panelId, token, "GET", "/api/backups/databases"), [panelId, token], { enabled: open && isPicking(draft) });

function Radio({ label, hint, selected, onPress }: { label: string; hint?: string; selected: boolean; onPress: () => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected, checked: selected }} onPress={onPress} style={{ flexDirection: "row", gap: 10, minHeight: 32, alignItems: hint ? "flex-start" : "center" }}>
    <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: "center", justifyContent: "center", borderColor: selected ? tokens.brand : tokens.border }}>{selected ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tokens.brand }} /> : null}</View>
    <View style={{ flex: 1 }}><Text style={{ color: tokens.textSecondary, fontSize: 14 }}>{label}</Text>{hint ? <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{hint}</Text> : null}</View>
  </Pressable>;
}

/** What a copy contains: the whole server, or databases, mail, panel settings and folders. */
export function BackupSources({ panelId, token, draft, onChange, databases }: { panelId: string; token: string; draft: SourcesDraft; onChange: (draft: SourcesDraft) => void; databases: ServerLoadState<DbGroup[]> }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [folders, setFolders] = useState(false);
  const set = (patch: Partial<SourcesDraft>) => onChange({ ...draft, ...patch });
  const group = { marginStart: 28, gap: 8 } as const;
  return <View style={{ gap: 10 }}>
    <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "600" }}>{t("Qué respaldar")}</Text>
    <Radio label={t("Servidor completo (curado)")} hint={t("Bases de datos, correo, configuración del panel y /etc /home /var/www /root")} selected={draft.full} onPress={() => set({ full: true })} />
    <Radio label={t("Personalizado")} selected={!draft.full} onPress={() => set({ full: false })} />
    {draft.full ? null : <View style={{ gap: 12 }}>
      <Checkbox label={t("Bases de datos")} value={draft.databases} onChange={value => set({ databases: value })} />
      {draft.databases ? <View style={group}>
        <Radio label={t("Todas")} selected={!draft.pick} onPress={() => set({ pick: false })} />
        <Radio label={t("Elegir…")} selected={draft.pick} onPress={() => set({ pick: true })} />
        {draft.pick ? <DatabasePicker databases={databases} selected={draft.selected} onChange={selected => set({ selected })} /> : null}
      </View> : null}
      <Checkbox label={t("Correo (vmail + Postfix/Dovecot)")} value={draft.mail} onChange={mail => set({ mail })} />
      <Checkbox label={t("Configuración del panel")} value={draft.panel} onChange={panel => set({ panel })} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ flex: 1, color: tokens.textSecondary, fontSize: 14 }}>{t("Carpetas")}</Text>
        <Button size="sm" variant="secondary" label={t("Añadir carpeta")} icon={<Ti name="folder-plus" size={16} />} onPress={() => setFolders(true)} />
      </View>
      {draft.paths.length ? draft.paths.map(path => <View key={path} style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: tokens.border, borderRadius: 8, paddingStart: 10 }}>
        <Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textSecondary, fontSize: 12, writingDirection: "ltr" }}>{path}</Text>
        <IconAction icon="x" label={`${t("Quitar")} ${path}`} onPress={() => set({ paths: draft.paths.filter(item => item !== path) })} />
      </View>) : <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Sin carpetas seleccionadas")}</Text>}
    </View>}
    <FolderDrawer visible={folders} onClose={() => setFolders(false)} panelId={panelId} token={token} added={draft.paths} onPick={paths => set({ paths: [...draft.paths, ...paths.filter(path => !draft.paths.includes(path))] })} />
  </View>;
}

function DatabasePicker({ databases, selected, onChange }: { databases: ServerLoadState<DbGroup[]>; selected: DbSelection[]; onChange: (selected: DbSelection[]) => void }) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [query, setQuery] = useState("");
  const note = { color: tokens.textMuted, fontSize: 12 } as const, needle = query.trim().toLowerCase();
  const groups = Array.isArray(databases.data) ? databases.data : null;
  const row = (database: DbSelection, available: boolean) => <Checkbox key={`${database.engine}:${database.name}`} label={available ? database.name : `${database.name} (${t("no disponible")})`} value={selected.some(sameDb(database))}
    onChange={on => onChange(on ? [...selected, database] : selected.filter(item => !sameDb(database)(item)))} />;
  const shown = (groups ?? []).flatMap(group => {
    const kept = selected.filter(item => item.engine === group.type && !group.databases.includes(item.name));
    if (ENGINES_DOWN(group) && !kept.length) return [];
    const names = group.databases.filter(name => name.toLowerCase().includes(needle));
    return [<View key={group.type} style={{ gap: 10 }}>
      <Text style={{ ...note, fontWeight: "700" }}>{group.label}</Text>
      {group.error ? <Text style={{ ...note, color: tokens.danger }}>{t("No se pudieron listar las bases de datos.")}</Text> : names.length || kept.length || ENGINES_DOWN(group) ? null : <Text style={note}>{group.databases.length ? t("Sin coincidencias") : t("(sin bases de datos)")}</Text>}
      {kept.map(item => row(item, false))}{names.map(name => row({ engine: group.type, name }, true))}
    </View>];
  });
  const failed = !!databases.error || !!groups?.some(group => group.error);
  return <View style={{ gap: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8, padding: 10 }}>
    <Input draft={false} value={query} onChangeText={setQuery} placeholder={t("Buscar base de datos…")} autoCapitalize="none" autoCorrect={false} />
    <Text style={note}>{t("Seleccionadas: {n}", { n: selected.length })}</Text>
    {databases.error ? <><Text accessibilityRole="alert" style={{ ...note, color: tokens.danger }}>{t("No se pudieron listar las bases de datos.")}</Text>{selected.map(item => row(item, true))}</>
      : !groups ? <Text style={note}>{t("Cargando…")}</Text> : shown.length ? shown : <Text style={note}>{t("No se detectaron motores de BD activos.")}</Text>}
    {failed || groups && !shown.length ? <Button size="sm" variant="secondary" label={t("Reintentar")} loading={databases.loading} style={{ alignSelf: "flex-start" }} onPress={() => void databases.reload()} /> : null}
  </View>;
}
