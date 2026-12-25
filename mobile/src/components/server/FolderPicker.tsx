import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { serverFilesApi, unwrap } from "../../api/serverApi";
import { Ti } from "../../features/app/Ti";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { loadSessionState } from "../../lib/session-state";
import { localizeServerError } from "../../lib/server-error-localization";
import { getThemeTokens } from "../../theme/colors";
import { FormDrawer } from "../ui/FormDrawer";
import { PanelText as Text } from "../ui/PanelText";
import { DialogFooter } from "./Form";

type Entry = { name: string; path: string; isDir?: boolean; type?: string };
const isFolder = (entry: Entry) => !!entry.isDir || entry.type === "dir";
const parentOf = (path: string) => path.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";

/** Browse the server and choose the open folder, or a file with `files`; `orFolder` accepts the open folder too. */
export function FolderPicker({ visible, onClose, onPick, panelId, token, initialPath = "/", files = false, orFolder = false, title }: {
  visible: boolean; onClose: () => void; onPick: (path: string, folder: boolean) => void; panelId: string; token: string; initialPath?: string; files?: boolean; orFolder?: boolean; title?: string;
}) {
  const language = loadSessionState().language;
  const t = (text: string) => nativeText(text, undefined, language);
  const tokens = getThemeTokens(useTheme().theme === "dark");
  const [folder, setFolder] = useState(initialPath || "/"), [entries, setEntries] = useState<Entry[] | null>(null), [file, setFile] = useState(""), [error, setError] = useState("");
  useEffect(() => { if (visible) { setFolder(initialPath || "/"); setFile(""); } }, [visible, initialPath]);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    setEntries(null); setError(""); setFile("");
    serverFilesApi.list(panelId, token, folder).then(response => {
      if (!current) return;
      const rows = unwrap<Entry[]>(response);
      setEntries(response.ok && Array.isArray(rows) ? rows.filter(entry => entry.name !== "." && entry.name !== ".." && (files || isFolder(entry))) : []);
      if (!response.ok) setError(localizeServerError(response.error ?? t("No se pudo leer la carpeta."), language));
    }, () => { if (current) { setEntries([]); setError(t("No se pudo leer la carpeta.")); } });
    return () => { current = false; };
  }, [visible, panelId, token, folder, files]);
  const row = { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: tokens.border } as const;
  return <FormDrawer visible={visible} onClose={onClose} title={title ?? t(files ? "Elegir archivo" : "Elegir carpeta")} language={language} scrollable={false}
    footer={<DialogFooter onCancel={onClose} cancelLabel={t("Cancelar")} submitLabel={orFolder && !file ? t("Usar esta carpeta") : t("Elegir")} disabled={files && !orFolder ? !file : !file && (!!error || !entries)} onSubmit={() => { onPick(file || folder, !file); onClose(); }} />}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("Carpeta superior")} accessibilityState={{ disabled: folder === "/" }} disabled={folder === "/"} onPress={() => setFolder(parentOf(folder))} style={row}>
      <Ti name="arrow-up" color={folder === "/" ? tokens.border : tokens.textMuted} />
      <Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textSecondary, fontSize: 13, writingDirection: "ltr" }}>{folder}</Text>
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, padding: 16 }}>{error}</Text> : null}
    <FlatList data={entries ?? []} keyExtractor={entry => entry.path} style={{ flex: 1 }} ListEmptyComponent={entries ? error ? undefined : <Text style={{ color: tokens.textMuted, padding: 24, textAlign: "center" }}>{t("Carpeta vacía")}</Text> : <ActivityIndicator style={{ padding: 24 }} color={tokens.brand} />}
      renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={item.name} accessibilityState={{ selected: item.path === file }} onPress={() => isFolder(item) ? setFolder(item.path) : setFile(item.path)}
        style={[row, item.path === file && { backgroundColor: tokens.brandDim }]}>
        <Ti name={isFolder(item) ? "folder" : "file"} color={isFolder(item) ? tokens.brand : tokens.textMuted} />
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14 }}>{item.name}</Text>
      </Pressable>} />
  </FormDrawer>;
}
