// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React, { useEffect, useRef } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, FileText, Images, Paperclip, Pencil, Phone, PhoneOff, SendHorizontal, Trash2, X } from "lucide-react-native";
import type { Attachment, CallView, Conversation, Message } from "../../../api/serverUserApi";
import { MarkdownView } from "../../../components/MarkdownView";
import { Button } from "../../../components/ui/Button";
import { IconButton } from "../../../components/ui/IconButton";
import { PanelText as Text } from "../../../components/ui/PanelText";
import { formatMessage } from "../../../i18n";
import { serverUserText } from "../../../i18n/server-user-messages";
import { callDuration, isViewableImage, messageStamp } from "../../../lib/messaging-format";
import { serverMediaSource } from "../../../lib/server-media-source";
import type { ThemeTokens } from "../../../theme/colors";
import { PersonBadge } from "./PersonRow";

export const attachmentPath = (id: string) => `/api/chat/attachments/${encodeURIComponent(id)}`;
const NEAR_BOTTOM = 80;

export function MessageThread({ serverId, conversation, messages, me, loading, busy, call: liveCall, hasOlder, fontSize, draft, pending, onDraft, onSend, onAttach, onRemovePending, onOlder, onBack, onCall, onFiles, onEdit, onDelete, onTranscript, onOpenFile, tokens, language }: {
  serverId: string; conversation: Conversation; messages: Message[]; me: string; loading: boolean; busy: boolean; call?: CallView; hasOlder: boolean; fontSize: number;
  draft: string; pending: Array<{ name: string }>; onDraft: (value: string) => void; onSend: () => void; onAttach: () => void; onRemovePending: (index: number) => void;
  onOlder: () => void; onBack: () => void; onCall: () => void; onFiles: () => void; onEdit: (message: Message) => void; onDelete: (message: Message) => void;
  onTranscript: (message: Message) => void; onOpenFile: (file: Attachment) => void; tokens: ThemeTokens; language: string;
}) {
  const t = serverUserText(language), insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null), stick = useRef(true);
  const last = messages.at(-1)?.id;
  // A new message brings the end into view; older pages keep the reading position.
  useEffect(() => { stick.current = true; }, [conversation.id, last]);
  const direct = conversation.kind === "dm";
  const nameOf = (message: Message) => message.fromDisplayName || conversation.memberNames?.[message.from] || (direct ? conversation.displayTitle : "") || t("chat.unknownUser");
  const icon = (label: string, node: React.ReactElement, onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={{ padding: 4 }}>{node}</Pressable>;
  const files = (message: Message) => message.attachments?.map(file => isViewableImage(file)
    ? <Pressable key={file.id} accessibilityRole="imagebutton" accessibilityLabel={file.name} onPress={() => onOpenFile(file)}><Image source={serverMediaSource(serverId, attachmentPath(file.id))} resizeMode="cover" resizeMethod="resize" style={{ width: 200, height: 150, borderRadius: 10 }} /></Pressable>
    : <Pressable key={file.id} accessibilityRole="button" accessibilityLabel={file.name} onPress={() => onOpenFile(file)} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, paddingHorizontal: 10, borderWidth: 1, borderColor: tokens.border, borderRadius: 8 }}><FileText size={16} color={tokens.textSecondary} /><Text numberOfLines={1} style={{ flexShrink: 1, color: tokens.textPrimary, fontSize: 13 }}>{file.name}</Text></Pressable>);
  const call = (message: Message) => {
    const summary = message.system!, done = summary.outcome === "completed", Icon = done ? Phone : PhoneOff;
    return <View key={message.id} style={{ alignItems: "center" }}><View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: tokens.border }}>
      <Icon size={13} color={tokens.textMuted} />
      <Text style={{ flexShrink: 1, color: tokens.textMuted, fontSize: 12 }}>{`${done ? formatMessage(t("chat.call.system.voice"), { duration: callDuration(summary.durationSec), count: summary.participants?.length ?? 0 }) : t(`chat.call.system.${summary.outcome}`)} · ${messageStamp(message.createdAt, language)}`}</Text>
      {summary.transcriptSegments ? <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onTranscript(message)}><Text style={{ color: tokens.brand, fontSize: 12, fontWeight: "600" }}>{t("chat.call.transcript.open")}</Text></Pressable> : null}
    </View></View>;
  };
  const canSend = !busy && (!!draft.trim() || !!pending.length);
  return <View testID="message-thread" style={{ flex: 1, minHeight: 0 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, minHeight: 56, borderBottomWidth: 1, borderBottomColor: tokens.border }}>
      {icon(t("chat.sections.latest"), <ArrowLeft size={20} color={tokens.textSecondary} />, onBack)}
      <PersonBadge name={conversation.displayTitle} group={!direct} online={direct && conversation.online} tokens={tokens} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: "600" }}>{conversation.displayTitle}</Text>
        <Text numberOfLines={1} style={{ color: tokens.textMuted, fontSize: 12 }}>{direct ? t(conversation.online ? "chat.online" : "chat.offline") : formatMessage(t("chat.membersCount"), { count: conversation.members.length })}</Text>
      </View>
      <IconButton variant="ghost" icon={<Phone size={18} color={liveCall ? "#10b981" : tokens.textSecondary} />} style={liveCall ? { borderWidth: 1, borderColor: "#10b98166", backgroundColor: "#10b9811a" } : undefined}
        accessibilityLabel={liveCall ? formatMessage(t("chat.call.inProgress"), { count: liveCall.participants.filter(person => person.state === "joined").length }) : t("chat.call.action")} onPress={onCall} />
      <IconButton variant="ghost" icon={<Images size={18} color={tokens.textSecondary} />} accessibilityLabel={t("chat.header.media")} onPress={onFiles} />
    </View>
    <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: 14, gap: 12 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }} scrollEventThrottle={64}
      onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => { stick.current = contentSize.height - contentOffset.y - layoutMeasurement.height < NEAR_BOTTOM; }}
      onLayout={() => { if (stick.current) scroll.current?.scrollToEnd({ animated: false }); }}
      onContentSizeChange={() => { if (stick.current) scroll.current?.scrollToEnd({ animated: false }); }}>
      {hasOlder ? <Button variant="ghost" size="sm" label={t("chat.pager.prev")} loading={busy} onPress={() => { stick.current = false; onOlder(); }} /> : null}
      {loading && !messages.length ? <ActivityIndicator color={tokens.brand} style={{ marginVertical: 32 }} /> : null}
      {!loading && !messages.length ? <Text style={{ color: tokens.textMuted, fontSize: 13, textAlign: "center", paddingVertical: 40 }}>{t("chat.emptyThread")}</Text> : null}
      {messages.map((message, index) => {
        if (message.system?.kind === "call") return call(message);
        const mine = message.from === me, first = messages[index - 1]?.from !== message.from;
        return <View key={message.id} style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
          {!mine && !direct && first ? <Text style={{ color: tokens.textMuted, fontSize: 12, fontWeight: "500", marginBottom: 3, marginStart: 4 }}>{nameOf(message)}</Text> : null}
          <View testID={mine ? "bubble-mine" : "bubble-other"} style={{ maxWidth: "85%", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, ...(mine ? { borderTopEndRadius: 4 } : { borderTopStartRadius: 4 }), backgroundColor: mine ? tokens.brandDim : tokens.bgCardSolid, borderWidth: 1, borderColor: mine ? "transparent" : tokens.border }}>
            {message.deletedAt ? <Text style={{ color: tokens.textMuted, fontSize, fontStyle: "italic" }}>{t("chat.deletedMessage")}</Text> : <>
              {message.body ? <MarkdownView text={message.body} tokens={tokens} fontSize={fontSize} copyLabel={t("chat.call.transcript.copy")} copiedLabel={t("chat.call.transcript.copied")} /> : null}
              {files(message)}
            </>}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2, marginHorizontal: 4 }}>
            <Text style={{ color: tokens.textMuted, fontSize: 11 }}>{[messageStamp(message.createdAt, language), message.editedAt && !message.deletedAt ? t("chat.edited") : ""].filter(Boolean).join(" ")}</Text>
            {mine && !message.deletedAt ? <>{icon(t("chat.edit"), <Pencil size={13} color={tokens.textMuted} />, () => onEdit(message))}{icon(t("chat.delete"), <Trash2 size={13} color={tokens.textMuted} />, () => onDelete(message))}</> : null}
          </View>
        </View>;
      })}
    </ScrollView>
    <View testID="message-composer" style={{ gap: 8, padding: 10, paddingBottom: Math.max(10, insets.bottom), borderTopWidth: 1, borderTopColor: tokens.border, backgroundColor: tokens.bgPrimary }}>
      {pending.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>{pending.map((file, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`${t("chat.delete")}: ${file.name}`} onPress={() => onRemovePending(index)} style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 36, maxWidth: 220, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: tokens.border }}><Text numberOfLines={1} style={{ flexShrink: 1, color: tokens.textSecondary, fontSize: 12 }}>{file.name}</Text><X size={14} color={tokens.textMuted} /></Pressable>)}</ScrollView> : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <IconButton variant="ghost" size={42} style={{ borderWidth: 1, borderColor: tokens.border }} icon={<Paperclip size={20} color={tokens.textSecondary} />} accessibilityLabel={t("chat.attach")} onPress={onAttach} />
        <TextInput accessibilityLabel={t("chat.composerPlaceholder")} placeholder={t("chat.composerPlaceholder")} placeholderTextColor={tokens.textMuted} multiline value={draft} onChangeText={onDraft}
          style={{ flex: 1, minHeight: 44, maxHeight: 132, borderWidth: 1, borderColor: tokens.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: tokens.textPrimary, backgroundColor: tokens.bgInput, fontSize: 15 }} />
        <IconButton variant="primary" size={44} disabled={!canSend} loading={busy} icon={<SendHorizontal size={20} />} accessibilityLabel={t("chat.send")} onPress={onSend} />
      </View>
    </View>
  </View>;
}
