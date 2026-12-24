// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { ClipboardPaste, CloudUpload, Download, FileText, Paperclip, Server, Upload } from "lucide-react-native";
import { callServerApi, downloadServerFile, getDirect, unwrap } from "../../api/serverApi";
import { MAX_ATTACHMENT_BASE64 } from "../../features/assistant/attachment-limits";
import { chatController } from "../../features/assistant/chat-controller";
import { chatStore } from "../../features/assistant/chat-store";
import { conversationMediaItems, type ConversationMediaItem as Media } from "../../features/assistant/conversation-media";
import { useAssistantComposer, useAssistantSession } from "../../features/assistant/hooks";
import { attachmentFormats } from "../../features/assistant/providers";
import type { ChatAttachment } from "../../features/assistant/types";
import { useTheme } from "../../hooks/useTheme";
import { formatMessage, getMessages } from "../../i18n";
import { nativeChatControls } from "../../i18n/native-chat-controls";
import { blobToBase64 } from "../../lib/blob-base64";
import { localizeServerError } from "../../lib/server-error-localization";
import { serverMediaSource } from "../../lib/server-media-source";
import { getThemeTokens, withAlpha } from "../../theme/colors";
import { Button } from "../ui/Button";
import { FormSheet } from "../ui/FormSheet";
import { IconButton } from "../ui/IconButton";
import { PanelText as Text } from "../ui/PanelText";
import { SegmentedControl } from "../ui/SegmentedControl";
import { chatNoticeText } from "./notice-text";
import { ServerFilePicker } from "./ServerFilePicker";

const PAGE_SIZE = 100;
const COLUMNS = 3;
/** The last row can be scrolled clear of the round buttons. */
const FABS_CLEARANCE = 208;
type Tab = "all" | "images" | "docs";
type Row = { key: string; heading?: string; images?: Media[]; file?: Media };
const isImage = (item: Media) => item.mimeType.startsWith("image/");

/** Everything attached in the chat, plus one-step upload from the phone or the server. */
export function NativeConversationMedia({ panelId, token, language, visible, onClose }: { panelId: string; token: string; language: string; visible: boolean; onClose: () => void }) {
  const { conversationId } = useAssistantSession(panelId), { attachmentTypes: types, attachments } = useAssistantComposer(panelId);
  const tokens = getThemeTokens(useTheme().theme === "dark"), labels = nativeChatControls(language), t = labels.media, pasteLabel = getMessages(language).assistantComposer.pasteImage;
  const [items, setItems] = useState<Media[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false), [hasMore, setHasMore] = useState(false), [reading, setReading] = useState(false);
  const [tab, setTab] = useState<Tab>("all"), [preview, setPreview] = useState<Media | null>(null), [picking, setPicking] = useState(false);
  const sequence = useRef(0), offset = useRef(0), loading = useRef(false);

  const load = async (stamp: number, older = false) => {
    const target = getDirect(panelId);
    if (!target || !conversationId || loading.current) return;
    loading.current = true; setReading(true); setError("");
    try {
      const response = await callServerApi(panelId, token, "GET", `/api/ai/conversations/${encodeURIComponent(conversationId)}/messages?limit=${PAGE_SIZE}&offset=${older ? offset.current : 0}`);
      if (sequence.current !== stamp) return;
      if (!response.ok) { setError(localizeServerError(response.error)); return; }
      const payload = unwrap<{ items?: unknown[]; messages?: unknown[]; hasMore?: boolean }>(response);
      const rows = Array.isArray(payload) ? payload : payload?.items ?? payload?.messages ?? [];
      const page = conversationMediaItems(rows, target.baseUrl);
      setItems(previous => older ? [...new Map([...previous, ...page].map(item => [item.url, item])).values()] : page);
      offset.current = (older ? offset.current : 0) + rows.length;
      setHasMore(!Array.isArray(payload) && !!payload?.hasMore && rows.length > 0);
    } catch (cause) {
      if (sequence.current === stamp) setError(localizeServerError(cause));
    } finally {
      if (sequence.current === stamp) { loading.current = false; setReading(false); }
    }
  };
  useEffect(() => {
    const stamp = ++sequence.current;
    loading.current = false; offset.current = 0;
    setItems([]); setPreview(null); setPicking(false); setHasMore(false); setError(""); setBusy(false); setReading(false);
    if (visible) void load(stamp);
    return () => { ++sequence.current; };
  }, [visible, panelId, conversationId]);

  /** Attaches and closes; otherwise returns why nothing was attached. */
  const add = (files: ChatAttachment[]): string | null => {
    if (chatController.addAttachments(panelId, files)) { onClose(); return null; }
    const notice = chatStore.getChat(panelId).notice;
    return notice ? chatNoticeText(notice, language) : t.attachFailed;
  };
  const upload = async () => {
    const stamp = sequence.current, before = chatStore.getChat(panelId).notice;
    setBusy(true); setError("");
    const added = await chatController.pickFile(panelId);
    if (sequence.current !== stamp) return;
    setBusy(false);
    if (added) { onClose(); return; }
    // Cancelling leaves Multimedia as it was.
    const notice = chatStore.getChat(panelId).notice;
    if (notice && notice !== before) setError(chatNoticeText(notice, language));
  };
  const paste = async () => {
    const before = chatStore.getChat(panelId).notice;
    setError("");
    await chatController.pasteImage(panelId);
    const { notice, attachments: now } = chatStore.getChat(panelId);
    if (notice && notice !== before) setError(chatNoticeText(notice, language));
    else if (now.length > attachments.length) onClose();
  };
  const useFile = async (item: Media, attach = false) => {
    const target = getDirect(panelId), stamp = sequence.current;
    if (!target || busy) return;
    if (attach && !types.includes(item.mimeType)) { setError(t.unsupported); return; }
    const current = () => sequence.current === stamp && getDirect(panelId)?.baseUrl === target.baseUrl && getDirect(panelId)?.bridgeSessionId === target.bridgeSessionId;
    setBusy(true); setError("");
    try {
      const blob = await downloadServerFile(panelId, token, item.url);
      if (!current()) return;
      if (attach && Math.ceil(blob.size / 3) * 4 > MAX_ATTACHMENT_BASE64) { setError(chatNoticeText({ kind: "attachTooLarge" }, language)); return; }
      const dataBase64 = await blobToBase64(blob);
      if (!current()) return;
      if (attach) {
        const reason = add([{ name: item.name, mime: item.mimeType, dataBase64 }]);
        if (reason) setError(reason);
        return;
      }
      const uri = `${FileSystem.cacheDirectory}luxipanel-media-${Date.now()}-${item.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      await FileSystem.writeAsStringAsync(uri, dataBase64, { encoding: FileSystem.EncodingType.Base64 });
      try { if (current()) await Sharing.shareAsync(uri, { mimeType: item.mimeType }); }
      finally { await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {}); }
    } catch {
      if (current()) setError(formatMessage(t.downloadFileError, { name: item.name }));
    } finally {
      if (current()) setBusy(false);
    }
  };

  const images = items.filter(isImage), docs = items.filter(item => !isImage(item));
  const shownImages = tab === "docs" ? [] : images, shownDocs = tab === "images" ? [] : docs, isEmpty = !shownImages.length && !shownDocs.length;
  const rows: Row[] = [];
  if (shownImages.length) {
    if (tab === "all") rows.push({ key: "images", heading: t.imagesSection });
    for (let index = 0; index < shownImages.length; index += COLUMNS) rows.push({ key: shownImages[index].url, images: shownImages.slice(index, index + COLUMNS) });
  }
  if (shownDocs.length) {
    if (tab === "all") rows.push({ key: "docs", heading: t.documentsSection });
    rows.push(...shownDocs.map(file => ({ key: file.url, file })));
  }
  const previewIndex = preview ? images.findIndex(item => item.url === preview.url) : -1;
  const failure = error ? <Text accessibilityRole="alert" style={{ color: tokens.danger, fontSize: 13, paddingHorizontal: 14, paddingTop: 8 }}>{error}</Text> : null;
  const older = hasMore ? <Button variant="ghost" size="sm" label={labels.older} loading={reading} onPress={() => void load(sequence.current, true)} /> : null;
  const emptyText = <Text style={{ color: tokens.textMuted, fontSize: 12, textAlign: "center" }}>{tab === "images" ? t.emptyImages : tab === "docs" ? t.emptyDocuments : t.emptyConversation}</Text>;

  const renderRow = ({ item: row }: { item: Row }) => {
    if (row.heading) return <Text accessibilityRole="header" style={{ color: tokens.textMuted, fontSize: 11, fontWeight: "600", textTransform: "uppercase", paddingTop: 12, paddingBottom: 6 }}>{row.heading}</Text>;
    if (row.images) return <View style={{ flexDirection: "row", gap: 8, paddingBottom: 8 }}>{row.images.map(item => <View key={item.url} style={{ width: "31%" }}>
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={item.name} onPress={() => { setError(""); setPreview(item); }}><Image source={serverMediaSource(panelId, item.url)} resizeMethod="resize" style={{ width: "100%", aspectRatio: 1, borderRadius: 8 }} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.attachToChat}: ${item.name}`} disabled={busy} onPress={() => void useFile(item, true)} style={{ minHeight: 36, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : 1 }}><Paperclip size={16} color={tokens.textSecondary} /></Pressable>
    </View>)}</View>;
    const file = row.file!;
    return <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: tokens.border }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.download}: ${file.name}`} disabled={busy} onPress={() => void useFile(file)} style={{ flex: 1, minWidth: 0, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <FileText size={20} color={tokens.textMuted} />
        <Text numberOfLines={1} style={{ flex: 1, color: tokens.textPrimary, fontSize: 14 }}>{file.name}</Text>
        <Download size={16} color={tokens.textMuted} />
      </Pressable>
      <IconButton variant="ghost" size={44} disabled={busy} icon={<Paperclip size={16} />} accessibilityLabel={`${t.attachToChat}: ${file.name}`} onPress={() => void useFile(file, true)} />
    </View>;
  };

  return <>
    <FormSheet visible={visible} onClose={() => { if (picking) { setPicking(false); setError(""); } else onClose(); }} title={picking ? t.fromServerTitle : t.mediaTitle} language={language} scrollable={false} fillHeight>
      {picking ? <ServerFilePicker panelId={panelId} token={token} types={types} attached={attachments.length} onAttach={add} tokens={tokens} language={language} /> : <>
        <View style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
          <SegmentedControl scroll value={tab} onChange={value => setTab(value as Tab)} items={[{ key: "all", label: t.all, count: items.length }, { key: "images", label: t.images, count: images.length }, { key: "docs", label: t.documents, count: docs.length }]} />
        </View>
        {failure}
        {!isEmpty ? <View style={{ flex: 1, minHeight: 0 }}>
          <FlatList key={tab} data={rows} keyExtractor={row => row.key} renderItem={renderRow} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: types.length ? FABS_CLEARANCE : 14 }} ListFooterComponent={older ?? undefined} />
          {types.length ? <View pointerEvents="box-none" style={{ position: "absolute", end: 16, bottom: 16, gap: 12, alignItems: "center" }}>
            <IconButton shape="round" size={48} disabled={busy} icon={<ClipboardPaste size={20} />} accessibilityLabel={pasteLabel} onPress={() => void paste()} />
            <IconButton shape="round" size={48} disabled={busy} icon={<Server size={20} />} accessibilityLabel={t.fromServerTitle} onPress={() => { setError(""); setPicking(true); }} />
            <IconButton variant="primary" shape="round" size={56} disabled={busy} icon={<Upload size={22} />} accessibilityLabel={t.fromDevice} onPress={() => void upload()} />
          </View> : null}
        </View>
          : reading && !items.length && !hasMore ? <ActivityIndicator color={tokens.brand} style={{ flex: 1 }} />
          : types.length ? <View testID="upload-zone" style={{ flex: 1, margin: 14, padding: 20, gap: 18, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 2, borderStyle: "dotted", borderColor: tokens.border, backgroundColor: withAlpha(tokens.brand, 0.04) }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandDim }}><CloudUpload size={30} color={tokens.brand} /></View>
            <View style={{ gap: 6 }}>
              <Text style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: "600", textAlign: "center" }}>{t.uploadToChat}</Text>
              <Text style={{ color: tokens.textMuted, fontSize: 14, textAlign: "center" }}>{t.uploadHint}</Text>
            </View>
            <View style={{ width: "100%", maxWidth: 300, gap: 8 }}>
              <Button label={t.fromDevice} icon={<Upload size={16} color="#ffffff" />} loading={busy} onPress={() => void upload()} />
              <Button label={t.fromServerTitle} variant="secondary" icon={<Server size={16} color={tokens.textSecondary} />} disabled={busy} onPress={() => { setError(""); setPicking(true); }} />
              <Button label={pasteLabel} variant="secondary" icon={<ClipboardPaste size={16} color={tokens.textSecondary} />} disabled={busy} onPress={() => void paste()} />
            </View>
            <View style={{ gap: 4 }}>
              <Text style={{ color: tokens.textMuted, fontSize: 12, textAlign: "center" }}>{formatMessage(t.allowedFormats, { formats: attachmentFormats(types) })}</Text>
              {emptyText}
            </View>
            {older}
          </View>
          : <View style={{ flex: 1, gap: 12, alignItems: "center", justifyContent: "center", padding: 32 }}>{emptyText}{older}</View>}
      </>}
    </FormSheet>
    <FormSheet visible={visible && !!preview} onClose={() => setPreview(null)} title={preview?.name} language={language} fillHeight>
      {preview ? <>
        <Image source={serverMediaSource(panelId, preview.url)} resizeMode="contain" resizeMethod="resize" style={{ width: "100%", height: 320 }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Button variant="ghost" label={t.previous} disabled={previewIndex <= 0} onPress={() => setPreview(images[previewIndex - 1])} />
          <Button variant="ghost" label={t.next} disabled={previewIndex < 0 || previewIndex >= images.length - 1} onPress={() => setPreview(images[previewIndex + 1])} />
        </View>
        <Button variant="secondary" label={t.download} disabled={busy} onPress={() => void useFile(preview)} />
        <Button label={t.attachToChat} disabled={busy} onPress={() => void useFile(preview, true)} />
        {failure}
      </> : null}
    </FormSheet>
  </>;
}
