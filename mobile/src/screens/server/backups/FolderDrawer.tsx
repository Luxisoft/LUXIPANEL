// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { serverFilesApi, unwrap } from "../../../api/serverApi";
import { Checkbox, DialogFooter } from "../../../components/server/Form";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { Input } from "../../../components/ui/Input";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { Ti } from "../../../features/app/Ti";
import { useTheme } from "../../../hooks/useTheme";
import { nativeText as t } from "../../../i18n/native-text";
import { getThemeTokens } from "../../../theme/colors";
import { IconAction } from "../module-kit";

type Entry = { name: string; path: string; isDir?: boolean; type?: string };
const parentOf = (path: string) => path.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";

/** Browses the server. With `added` several folders are marked, also across levels; without it the open one is used. */
export function FolderDrawer({ visible, onClose, onPick, panelId, token, initialPath = "/", added }: {
  visible: boolean; onClose: () => void; onPick: (paths: string[]) => void; panelId: string; token: string; initialPath?: string; added?: string[];
}) {
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [folder, setFolder] = useState("/"), [entries, setEntries] = useState<Entry[] | null>(null), [failed, setFailed] = useState(false);
  const [query, setQuery] = useState(""), [marked, setMarked] = useState<string[]>([]);
  useEffect(() => { if (visible) { setFolder(initialPath || "/"); setMarked([]); } }, [visible, initialPath]);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    setEntries(null); setFailed(false); setQuery("");
    const finish = (rows: Entry[] | null) => { if (current) { setEntries((rows ?? []).filter(entry => (entry.isDir || entry.type === "dir") && entry.name !== "." && entry.name !== "..")); setFailed(!rows); } };
    serverFilesApi.list(panelId, token, folder).then(response => { const rows = unwrap<Entry[]>(response); finish(Array.isArray(rows) ? rows : null); }, () => finish(null));
    return () => { current = false; };
  }, [visible, panelId, token, folder]);
  const multiple = !!added, rows = (entries ?? []).filter(entry => entry.name.toLowerCase().includes(query.trim().toLowerCase()));
  const empty = failed ? t("No se pudo listar esta ruta (¿permisos?).") : entries?.length ? t("Sin coincidencias") : t("(sin subcarpetas)");
  return <FormDrawer visible={visible} onClose={onClose} title={t("Seleccionar carpeta")} scrollable={false}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={multiple ? t("Añadir ({n})", { n: marked.length }) : t("Usar esta carpeta")} disabled={multiple ? !marked.length : failed || !entries} onSubmit={() => { onPick(multiple ? marked : [folder]); onClose(); }} />}>
    <View style={{ padding: 16, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <IconAction icon="arrow-up" label={t("Subir")} disabled={folder === "/"} onPress={() => setFolder(parentOf(folder))} />
        <Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textSecondary, fontSize: 13, writingDirection: "ltr" }}>{folder}</Text>
      </View>
      <Input draft={false} value={query} onChangeText={setQuery} placeholder={t("Buscar carpeta…")} autoCapitalize="none" autoCorrect={false} />
      {multiple ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Seleccionadas: {n}", { n: marked.length })}</Text> : null}
    </View>
    <FlatList data={rows} keyExtractor={entry => entry.path} style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={entries ? <Text style={{ color: failed ? tokens.danger : tokens.textMuted, padding: 24, textAlign: "center" }}>{empty}</Text> : <ActivityIndicator style={{ padding: 24 }} color={tokens.brand} />}
      renderItem={({ item }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: tokens.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t("Abrir")} ${item.name}`} onPress={() => setFolder(item.path)} style={{ flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ti name="folder" color={tokens.brand} /><Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14 }}>{item.name}</Text>
        </Pressable>
        {!multiple ? null : added.includes(item.path) ? <Text style={{ color: tokens.textMuted, fontSize: 12 }}>{t("Añadida")}</Text>
          : <Checkbox label={t("Elegir")} value={marked.includes(item.path)} onChange={on => setMarked(old => on ? [...old, item.path] : old.filter(path => path !== item.path))} />}
      </View>} />
  </FormDrawer>;
}
