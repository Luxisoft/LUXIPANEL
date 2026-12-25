import React, { useContext, useEffect, useState } from "react";
import { Image, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { MessageCirclePlus, MessagesSquare, User, UsersRound } from "lucide-react-native";
import { downloadServerFile } from "../../api/serverApi";
import type { Attachment, DirectoryUser, Message } from "../../api/serverUserApi";
import { ServerModuleScreen } from "../../components/server/ServerModuleScreen";
import { Button } from "../../components/ui/Button";
import { ConfirmationModal } from "../../components/ui/ConfirmationModal";
import { FormDrawer } from "../../components/ui/FormDrawer";
import { FormSheet } from "../../components/ui/FormSheet";
import { PanelText as Text } from "../../components/ui/PanelText";
import { useTheme } from "../../hooks/useTheme";
import { nativeText } from "../../i18n/native-text";
import { serverUserText } from "../../i18n/server-user-messages";
import { blobToBase64 } from "../../lib/blob-base64";
import { isViewableImage, viewOf, type MessagingView } from "../../lib/messaging-format";
import { startServerCall } from "../../lib/server-calls";
import { localizeServerError } from "../../lib/server-error-localization";
import { serverMediaSource } from "../../lib/server-media-source";
import { loadSessionState } from "../../lib/session-state";
import { useServerMessaging } from "../../lib/use-server-messaging";
import { useServerPreferences } from "../../lib/use-server-preferences";
import { getThemeTokens } from "../../theme/colors";
import { NativeModuleContext, useNativeModuleBack, useNativeModuleVisible } from "../main/native-module-context";
import { ChatPreferenceFields } from "./messaging/ChatPreferenceFields";
import { ConversationFiles } from "./messaging/ConversationFiles";
import { attachmentPath, MessageThread } from "./messaging/MessageThread";
import { MessagingList } from "./messaging/MessagingList";
import { NewConversation } from "./messaging/NewConversation";

type PendingAttachment = { name: string; mimeType: string; dataBase64: string };
const MAX_ATTACHMENT_MB = 15;
const FONT_SIZES: Record<string, number> = { sm: 12, lg: 18 };

export function NativeMessagingScreen({ panelId, onBack }: { panelId: string; token: string; onBack: () => void }) {
  const visible = useNativeModuleVisible(), moduleContext = useContext(NativeModuleContext);
  const chat = useServerMessaging(panelId, visible), tokens = getThemeTokens(useTheme().theme === "dark");
  const language = loadSessionState().language, t = serverUserText(language);
  const [view, setView] = useState<MessagingView>("people");
  const [newChat, setNewChat] = useState(false), [files, setFiles] = useState(false), [preview, setPreview] = useState<Attachment | null>(null);
  const [editing, setEditing] = useState<Message | null>(null), [editBody, setEditBody] = useState(""), [deleting, setDeleting] = useState<Message | null>(null);
  const [saving, setSaving] = useState(false), [transcript, setTranscript] = useState("");
  const [attachments, setAttachments] = useState<Record<string, PendingAttachment[]>>({});
  const selected = chat.conversations.find(row => row.id === chat.active), pending = chat.active ? attachments[chat.active] ?? [] : [];

  useEffect(() => {
    if (visible && moduleContext?.selectedView) void chat.select(moduleContext.selectedView);
  }, [visible, moduleContext?.selectedView, moduleContext?.viewRevision]);
  // Leaving a chat opened from a notification returns to the list it belongs to.
  useEffect(() => { if (selected) setView(viewOf(selected)); }, [selected?.id]);
  useNativeModuleBack(!!selected, chat.clearSelection);

  const safely = async (action: () => Promise<unknown>) => {
    try { await action(); } catch (error) { chat.setError(error instanceof Error ? error.message : t("chat.errorLoad")); }
  };
  const open = async (id: string | undefined, create: () => Promise<boolean>) => {
    if (id) { await chat.select(id); setNewChat(false); }
    else if (await create()) setNewChat(false);
  };
  const openPerson = (user: DirectoryUser) => void open(chat.conversations.find(row => row.kind === "dm" && row.otherUser === user.username)?.id, () => chat.create({ kind: "dm", username: user.username }));
  const openGroup = (group: string) => void open(chat.conversations.find(row => row.kind === "linux-group" && row.linuxGroup === group)?.id, () => chat.create({ kind: "linux-group", group }));

  const attach = () => safely(async () => {
    const id = chat.active, result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (result.canceled || !id) return;
    const chosen: PendingAttachment[] = [];
    for (const asset of result.assets) {
      const file = new File(asset.uri);
      if ((asset.size ?? file.size ?? 0) > MAX_ATTACHMENT_MB * 1_000_000) throw new Error(nativeText("{name} supera el límite de {size} MB.", { name: asset.name, size: MAX_ATTACHMENT_MB }, language));
      chosen.push({ name: asset.name, mimeType: asset.mimeType ?? "application/octet-stream", dataBase64: await file.base64() });
    }
    setAttachments(previous => ({ ...previous, [id]: [...(previous[id] ?? []), ...chosen] }));
  });
  const send = () => {
    const id = chat.active;
    if (id) void chat.send(pending).then(sent => { if (sent) setAttachments(previous => ({ ...previous, [id]: [] })); });
  };
  const download = (file: Attachment) => safely(async () => {
    const blob = await downloadServerFile(panelId, "", attachmentPath(file.id));
    const target = new File(Paths.cache, file.name.replace(/[^a-zA-Z0-9._-]/g, "_"));
    target.write(Uint8Array.from(atob(await blobToBase64(blob)), char => char.charCodeAt(0)));
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(target.uri);
  });
  const openFile = (file: Attachment) => { if (isViewableImage(file)) setPreview(file); else void download(file); };
  const change = async (request: () => Promise<Message>, done: () => void) => {
    setSaving(true);
    await safely(async () => {
      const updated = await request();
      chat.setMessages(previous => previous.map(row => row.id === updated.id ? updated : row));
      chat.setError("");
      done();
    });
    setSaving(false);
  };
  const showTranscript = (message: Message) => safely(async () => {
    const { segments } = await chat.api.transcript(message.convId, message.id);
    setTranscript(segments.map(segment => `${segment.speakerDisplayName ?? ""}: ${segment.text}`).join("\n") || t("chat.call.transcript.empty"));
  });

  const unread = (key: MessagingView) => chat.conversations.filter(row => row.unread && viewOf(row) === key).length || undefined;
  const failure = chat.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{localizeServerError(chat.error)}</Text> : null;
  return <ServerModuleScreen fill hideNav={!!selected} title={t("chat.pageTitle")} onBack={onBack} error={chat.error} onRetry={() => void chat.refresh()}
    // The floating menu would cover the composer: inside a chat, the arrow and Back return to the list.
    tabs={selected ? [] : [{ key: "people", label: t("chat.newChat.tabDirect"), icon: <User size={16} />, count: unread("people") }, { key: "groups", label: t("chat.sections.groups"), icon: <UsersRound size={16} />, count: unread("groups") }]}
    activeTab={view} onTabChange={key => setView(key as MessagingView)}
    titleAction={{ label: nativeText("Nuevo", undefined, language), showLabel: true, icon: <MessageCirclePlus />, onPress: () => setNewChat(true) }}
    settingsPages={[{ key: "chat", label: t("chat.settings.title"), icon: <MessagesSquare size={20} />, content: <MessagingSettings panelId={panelId} /> }]}>
    <View style={selected ? { display: "none" } : { flex: 1, minHeight: 0 }}>
      <MessagingList key={view} view={view} conversations={chat.conversations} directory={chat.directory} me={chat.me} loading={!chat.listLoaded} pageSize={Number(chat.preferences.groups.latestPageSize) || 5}
        calls={chat.liveCalls} groupsCollapsed={!!chat.preferences.groups.collapsedByDefault} onSelect={id => void chat.select(id)} onOpenPerson={openPerson} onOpenGroup={openGroup} tokens={tokens} language={language} />
    </View>
    {selected ? <MessageThread key={selected.id} serverId={panelId} conversation={selected} messages={chat.messages} me={chat.me} loading={chat.loading} busy={chat.busy} hasOlder={chat.hasOlder} call={chat.calls[selected.id]}
      fontSize={FONT_SIZES[String(chat.preferences.appearance.fontSize)] ?? 14} draft={chat.draft} pending={pending} onDraft={chat.setDraft} onSend={send} onAttach={() => void attach()}
      onRemovePending={index => setAttachments(previous => ({ ...previous, [selected.id]: pending.filter((_, i) => i !== index) }))} onOlder={() => void chat.older()} onBack={chat.clearSelection}
      onCall={() => void safely(() => startServerCall(panelId, selected.id))} onFiles={() => setFiles(true)} onEdit={message => { setEditing(message); setEditBody(message.body); }} onDelete={setDeleting}
      onTranscript={message => void showTranscript(message)} onOpenFile={openFile} tokens={tokens} language={language} /> : null}
    {selected ? <ConversationFiles serverId={panelId} conversation={selected} visible={files} revision={chat.messages.reduce((total, message) => total + (message.attachments?.length ?? 0), 0)} load={chat.api.attachments} onOpen={openFile} onClose={() => setFiles(false)} tokens={tokens} language={language} /> : null}
    <NewConversation visible={newChat} directory={chat.directory} me={chat.me} error={chat.error} busy={chat.busy} onPerson={openPerson} onGroup={openGroup} onCreate={(title, members) => void open(undefined, () => chat.create({ kind: "group", title, members }))} onClose={() => setNewChat(false)} tokens={tokens} language={language} />
    <FormSheet visible={!!preview} onClose={() => setPreview(null)} title={preview?.name} language={language} fillHeight>
      {preview ? <>
        <Image source={serverMediaSource(panelId, attachmentPath(preview.id))} resizeMode="contain" resizeMethod="resize" style={{ width: "100%", height: 360 }} />
        <Button label={t("chat.media.download")} variant="secondary" onPress={() => void download(preview)} />
      </> : null}
    </FormSheet>
    <FormDrawer visible={!!editing} onClose={() => setEditing(null)} title={t("chat.edit")} language={language}
      footer={<Button label={t("chat.save")} loading={saving} disabled={!editBody.trim()} onPress={() => { if (editing) void change(() => chat.api.edit(editing.convId, editing.id, editBody.trim()), () => setEditing(null)); }} />}>
      {failure}
      <TextInput accessibilityLabel={t("chat.edit")} multiline value={editBody} onChangeText={setEditBody} style={{ minHeight: 120, textAlignVertical: "top", borderWidth: 1, borderColor: tokens.border, borderRadius: 10, padding: 12, color: tokens.textPrimary, backgroundColor: tokens.bgInput }} />
    </FormDrawer>
    <ConfirmationModal visible={!!deleting} danger submitting={saving} language={language} title={t("chat.delete")} message={deleting?.body} confirmLabel={t("chat.delete")} cancelLabel={t("chat.cancel")} onCancel={() => setDeleting(null)}
      onConfirm={async () => { if (deleting) await change(() => chat.api.remove(deleting.convId, deleting.id), () => setDeleting(null)); }}>{failure}</ConfirmationModal>
    <FormSheet visible={!!transcript} onClose={() => setTranscript("")} title={t("chat.call.transcript.title")} language={language}>
      <Text selectable style={{ color: tokens.textPrimary }}>{transcript}</Text>
    </FormSheet>
  </ServerModuleScreen>;
}

function MessagingSettings({ panelId }: { panelId: string }) {
  const p = useServerPreferences(panelId, useNativeModuleVisible()), tokens = getThemeTokens(useTheme().theme === "dark");
  return <>
    {p.error ? <Text accessibilityRole="alert" style={{ color: tokens.danger }}>{localizeServerError(p.error)}</Text> : p.notice ? <Text style={{ color: tokens.textSecondary }}>{p.notice}</Text> : null}
    <ChatPreferenceFields p={p} />
  </>;
}
