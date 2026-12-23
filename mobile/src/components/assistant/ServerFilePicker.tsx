// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from "react-native";
import { ArrowUp, FileText, Folder, Image as ImageIcon, Square, SquareCheckBig } from "lucide-react-native";
import { downloadServerFile, serverFilesApi, unwrap } from "../../api/serverApi";
import { MAX_ATTACHMENT_BASE64, MAX_ATTACHMENTS } from "../../features/assistant/attachment-limits";
import { guessMime } from "../../features/assistant/attachments";
import type { ChatAttachment } from "../../features/assistant/types";
import { formatMessage } from "../../i18n";
import { nativeChatControls } from "../../i18n/native-chat-controls";
import { blobToBase64 } from "../../lib/blob-base64";
import { localizeServerError } from "../../lib/server-error-localization";
import type { ThemeTokens } from "../../theme/colors";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { moduleInputMetrics } from "../ui/ModuleUi";
import { PanelText as Text } from "../ui/PanelText";
import { chatNoticeText } from "./notice-text";

type Entry = { name: string; path: string; isDir?: boolean; type?: string; size?: number };
const isFolder = (entry: Entry) => !!entry.isDir || entry.type === "dir";
const parentOf = (path: string) => path.replace(/\/+$/, "").replace(/\/[^/]*$/, "") || "/";
const tooLarge = (size = 0) => Math.ceil(size / 3) * 4 > MAX_ATTACHMENT_BASE64;

/** Folders of the server and only the files the active AI can read. */
export function ServerFilePicker({ panelId, token, types, attached, onAttach, tokens, language }: {
  panelId: string; token: string; types: string[]; /** Files the message already has. */ attached: number;
  /** Returns the reason when nothing could be attached. */ onAttach: (files: ChatAttachment[]) => string | null;
  tokens: ThemeTokens; language: string;
}) {
  const t = nativeChatControls(language).media;
  const [folder, setFolder] = useState("/"), [query, setQuery] = useState(""), [entries, setEntries] = useState<Entry[] | null>(null);
  const [selected, setSelected] = useState<Record<string, Entry>>({}), [attaching, setAttaching] = useState(false), [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let current = true;
    setEntries(null); setError("");
    serverFilesApi.list(panelId, token, folder).then(response => {
      if (!current) return;
      const rows = unwrap<Entry[]>(response);
      setEntries(response.ok && Array.isArray(rows) ? rows : []);
      if (!response.ok) setError(response.error ? localizeServerError(response.error) : t.readFolderError);
    }, () => { if (current) { setEntries([]); setError(t.readFolderError); } });
    return () => { current = false; };
  }, [panelId, token, folder, t]);

  const term = query.trim().toLowerCase(), picks = Object.values(selected), full = attached + picks.length >= MAX_ATTACHMENTS;
  const shown = (entries ?? []).filter(entry => entry.name !== "." && entry.name !== ".." && (isFolder(entry) || types.includes(guessMime(entry.name))) && entry.name.toLowerCase().includes(term));
  const open = (path: string) => { setQuery(""); setFolder(path); };
  const press = (entry: Entry) => {
    if (isFolder(entry)) { open(entry.path); return; }
    if (tooLarge(entry.size)) { setError(chatNoticeText({ kind: "attachTooLarge" }, language)); return; }
    setError("");
    setSelected(previous => {
      const { [entry.path]: chosen, ...rest } = previous;
      return chosen ? rest : { ...previous, [entry.path]: entry };
    });
  };
  const attach = async () => {
    let reason = t.attachFailed;
    setAttaching(true); setError("");
    try {
      const files: ChatAttachment[] = [];
      // One at a time: several files in memory at once are too much for a phone.
      for (const entry of picks) {
        reason = formatMessage(t.downloadFileError, { name: entry.name });
        const blob = await downloadServerFile(panelId, token, `/api/files/download?path=${encodeURIComponent(entry.path)}`);
        if (!alive.current) return;
        if (tooLarge(blob.size)) { setError(chatNoticeText({ kind: "attachTooLarge" }, language)); return; }
        files.push({ name: entry.name, mime: guessMime(entry.name), dataBase64: await blobToBase64(blob) });
      }
      if (!alive.current) return;
      setError(onAttach(files) ?? "");
    } catch {
      if (alive.current) setError(reason);
    } finally {
      if (alive.current) setAttaching(false);
    }
  };

  return <View testID="server-file-picker" style={{ flex: 1, minHeight: 0 }}>
    <View style={{ gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <IconButton size={44} accessibilityLabel={t.upFolder} disabled={folder === "/" || attaching} icon={<ArrowUp size={18} />} onPress={() => open(parentOf(folder))} />
        <Text numberOfLines={1} ellipsizeMode="head" style={{ flex: 1, color: tokens.textSecondary, fontSize: 13, writingDirection: "ltr" }}>{folder}</Text>
      </View>
      <TextInput value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} placeholder={t.searchPlaceholder} placeholderTextColor={tokens.textMuted} accessibilityLabel={t.searchPlaceholder}
        style={{ ...moduleInputMetrics, color: tokens.textPrimary, borderColor: tokens.border, backgroundColor: tokens.bgInput }} />
      {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
    <FlatList data={shown} extraData={selected} keyExtractor={entry => entry.path} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32 }}>
        {entries ? <Text style={{ color: tokens.textMuted, fontSize: 14, textAlign: "center" }}>{t.emptyFolder}</Text> : <ActivityIndicator accessibilityLabel={t.loading} color={tokens.brand} />}
      </View>}
      renderItem={({ item }) => {
        const directory = isFolder(item), checked = !!selected[item.path], disabled = attaching || (!directory && !checked && full);
        const Icon = directory ? Folder : guessMime(item.name).startsWith("image/") ? ImageIcon : FileText, Box = checked ? SquareCheckBig : Square;
        return <Pressable accessibilityRole={directory ? "button" : "checkbox"} accessibilityLabel={item.name} accessibilityState={directory ? { disabled } : { checked, disabled }} disabled={disabled} onPress={() => press(item)}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: tokens.border, opacity: disabled ? 0.5 : 1 }}>
          <Icon size={20} color={directory ? tokens.brand : tokens.textMuted} />
          <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14 }}>{item.name}</Text>
          {directory ? null : <Box size={20} color={checked ? tokens.brand : tokens.textMuted} />}
        </Pressable>;
      }} />
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 12, borderTopWidth: 1, borderTopColor: tokens.border }}>
      <Text style={{ flex: 1, color: tokens.textMuted, fontSize: 12 }}>{formatMessage(t.selectedCount, { count: picks.length })}</Text>
      <Button label={formatMessage(t.attach, { count: picks.length || "" }).replace(/\s+/g, " ").trim()} loading={attaching} disabled={!picks.length} onPress={() => void attach()} />
    </View>
  </View>;
}
