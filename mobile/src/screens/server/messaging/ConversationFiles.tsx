// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { Download, FileText } from "lucide-react-native";
import type { Attachment, Conversation, ConversationFile } from "../../../api/serverUserApi";
import { FormDrawer } from "../../../components/ui/FormDrawer";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { SegmentedControl } from "../../../components/ui/SegmentedControl";
import { formatMessage } from "../../../i18n";
import { serverUserText } from "../../../i18n/server-user-messages";
import { FILE_KINDS, fileKind, fileSize, isViewableImage, messageStamp, type FileKind } from "../../../lib/messaging-format";
import { localizeServerError } from "../../../lib/server-error-localization";
import { serverMediaSource } from "../../../lib/server-media-source";
import type { ThemeTokens } from "../../../theme/colors";
import { attachmentPath } from "./MessageThread";

/** Every file shared in a conversation, by type. */
export function ConversationFiles({ serverId, conversation, visible, revision, load, onOpen, onClose, tokens, language }: {
  serverId: string; conversation: Conversation; visible: boolean; /** Changes when a file arrives. */ revision: number;
  load: (id: string) => Promise<ConversationFile[]>; onOpen: (file: Attachment) => void; onClose: () => void; tokens: ThemeTokens; language: string;
}) {
  const t = serverUserText(language);
  const [files, setFiles] = useState<ConversationFile[] | null>(null), [error, setError] = useState(""), [chosen, setChosen] = useState<FileKind | null>(null);
  useEffect(() => { setFiles(null); setChosen(null); }, [conversation.id]);
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    load(conversation.id).then(rows => { if (alive) { setFiles(rows); setError(""); } }, cause => { if (alive) setError(cause instanceof Error ? cause.message : String(cause)); });
    return () => { alive = false; };
  }, [visible, conversation.id, revision, load]);
  const byKind = (kind: FileKind) => (files ?? []).filter(file => fileKind(file) === kind);
  const kind = chosen ?? FILE_KINDS.find(item => byKind(item).length) ?? "images", shown = byKind(kind);
  return <FormDrawer visible={visible} onClose={onClose} title={t("chat.media.title")} language={language}>
    <SegmentedControl scroll value={kind} onChange={value => setChosen(value as FileKind)} items={FILE_KINDS.map(item => ({ key: item, label: t(`chat.media.tabs.${item}`), count: byKind(item).length }))} />
    {error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{localizeServerError(error)}</Text> : null}
    {!files && !error ? <ActivityIndicator color={tokens.brand} style={{ marginVertical: 32 }} /> : null}
    {files && !shown.length ? <Text style={{ color: tokens.textMuted, textAlign: "center", paddingVertical: 32 }}>{t(files.length ? "chat.media.emptyTab" : "chat.media.empty")}</Text> : null}
    <View style={kind === "images" ? { flexDirection: "row", flexWrap: "wrap", gap: 8 } : { gap: 4 }}>{shown.map(file => isViewableImage(file)
      ? <Pressable key={file.id} accessibilityRole="imagebutton" accessibilityLabel={file.name} onPress={() => onOpen(file)} style={{ width: "31%", aspectRatio: 1 }}><Image source={serverMediaSource(serverId, attachmentPath(file.id))} resizeMethod="resize" style={{ width: "100%", height: "100%", borderRadius: 8 }} /></Pressable>
      : <Pressable key={file.id} accessibilityRole="button" accessibilityLabel={`${t("chat.media.download")}: ${file.name}`} onPress={() => onOpen(file)} style={{ width: "100%", flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
        <FileText size={20} color={tokens.textMuted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 14 }}>{file.name}</Text>
          <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{[fileSize(file.size), messageStamp(file.createdAt, language), formatMessage(t("chat.media.sentBy"), { name: file.fromDisplayName || conversation.memberNames?.[file.from] || t("chat.unknownUser") })].filter(Boolean).join(" · ")}</Text>
        </View>
        <Download size={18} color={tokens.textMuted} />
      </Pressable>)}</View>
  </FormDrawer>;
}
